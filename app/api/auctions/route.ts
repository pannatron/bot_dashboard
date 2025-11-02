import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Auction from '@/app/lib/models/Auction';
import Bakugan from '@/app/lib/models/Bakugan';
import User from '@/app/lib/models/User';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { ablyServer, getAuctionChannelName, AUCTION_UPDATE_EVENT } from '@/app/lib/ably-server';
import { apiCache, generateCacheKey } from '@/app/lib/cache';
import { updateAuctionStatusIfNeeded } from '@/app/lib/auction-status-updater';

// GET /api/auctions - Get all auctions with optional filtering
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    
    // Build query based on search parameters
    const query: any = {};
    
    // Filter by status - default to active and pending only
    const status = searchParams.get('status');
    if (status) {
      query.status = status;
    } else {
      // If no status specified, only show active and pending auctions
      query.status = { $in: ['active', 'pending'] };
    }
    
    // Filter by seller
    const seller = searchParams.get('seller');
    if (seller) {
      query.seller = seller;
    }
    
    // Filter by bakugan
    const bakugan = searchParams.get('bakugan');
    if (bakugan) {
      query.bakugan = bakugan;
    }
    
    // Get additional filter parameters
    const search = searchParams.get('search');
    const element = searchParams.get('element');
    const series = searchParams.get('series');
    
    // Pagination
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;
    
    // Generate cache key
    const cacheKey = generateCacheKey('auctions', {
      status: status || 'active_pending_only',
      seller: seller || 'all',
      bakugan: bakugan || 'all',
      search: search || 'all',
      element: element || 'all',
      series: series || 'all',
      page,
      limit
    });
    
    // Update auction statuses if needed (real-time update)
    try {
      await updateAuctionStatusIfNeeded();
    } catch (statusUpdateError) {
      console.error('Error updating auction statuses:', statusUpdateError);
      // Continue even if status update fails
    }
    
    // Check cache first (after status update)
    const cached = apiCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      return response;
    }
    
    // Build aggregation pipeline for better performance
    const pipeline: any[] = [
      // Match stage
      { $match: query },
      
      // Lookup stages for population
      {
        $lookup: {
          from: 'bakugans',
          localField: 'bakugan',
          foreignField: '_id',
          as: 'bakugan',
          pipeline: [
            { $project: { names: 1, imageUrl: 1, element: 1, size: 1, currentPrice: 1, series: 1 } }
          ]
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'seller',
          foreignField: '_id',
          as: 'seller',
          pipeline: [
            { $project: { username: 1, name: 1, image: 1, subscriptionPlan: 1 } }
          ]
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'winner',
          foreignField: '_id',
          as: 'winner',
          pipeline: [
            { $project: { username: 1, name: 1, image: 1 } }
          ]
        }
      },
      
      // Unwind arrays from lookups
      { $unwind: { path: '$bakugan', preserveNullAndEmptyArrays: false } },
      { $unwind: { path: '$seller', preserveNullAndEmptyArrays: false } },
      { $unwind: { path: '$winner', preserveNullAndEmptyArrays: true } },
      
      // Additional filtering after population
      ...(search || element || series ? [{
        $match: {
          ...(search && {
            'bakugan.names': { $regex: search, $options: 'i' }
          }),
          ...(element && {
            'bakugan.element': element
          }),
          ...(series && {
            'bakugan.series': series
          })
        }
      }] : []),
      
      // Add computed fields for sorting
      {
        $addFields: {
          subscriptionPriority: {
            $switch: {
              branches: [
                { case: { $eq: ['$seller.subscriptionPlan', 'elite'] }, then: 3 },
                { case: { $eq: ['$seller.subscriptionPlan', 'pro'] }, then: 2 },
                { case: { $eq: ['$seller.subscriptionPlan', 'basic'] }, then: 1 }
              ],
              default: 0
            }
          },
          statusPriority: {
            $switch: {
              branches: [
                { case: { $eq: ['$status', 'active'] }, then: 3 },
                { case: { $eq: ['$status', 'pending'] }, then: 2 },
                { case: { $eq: ['$status', 'completed'] }, then: 1 }
              ],
              default: 0
            }
          },
          // Only keep last 3 bids for performance
          recentBids: { $slice: ['$bids', -3] }
        }
      },
      
      // Sort by priority
      {
        $sort: {
          subscriptionPriority: -1,
          statusPriority: -1,
          createdAt: -1
        }
      },
      
      // Replace bids with recentBids and remove computed fields
      {
        $addFields: {
          bids: '$recentBids'
        }
      },
      {
        $project: {
          subscriptionPriority: 0,
          statusPriority: 0,
          recentBids: 0
        }
      }
    ];
    
    // Get total count first (without pagination and field manipulation)
    const totalCountPipeline = pipeline.slice(0, -3); // Remove the last 3 stages (addFields, project, and any pagination)
    totalCountPipeline.push({ $count: 'total' });
    const totalResult = await Auction.aggregate(totalCountPipeline);
    const total = totalResult[0]?.total || 0;
    
    // Add pagination to main pipeline
    pipeline.push(
      { $skip: skip },
      { $limit: limit }
    );
    
    // Execute aggregation
    const auctions = await Auction.aggregate(pipeline);
    
    // Prepare response data
    const responseData = {
      auctions: auctions,
      totalCount: total,
      pagination: {
        total: total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    };
    
    // Cache the result for 30 seconds
    apiCache.set(cacheKey, responseData, 30000);
    
    // Set cache headers for better performance
    const response = NextResponse.json(responseData);
    
    // Add cache headers
    response.headers.set('X-Cache', 'MISS');
    response.headers.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    response.headers.set('CDN-Cache-Control', 'public, max-age=30');
    response.headers.set('Vercel-CDN-Cache-Control', 'public, max-age=30');
    
    return response;
  } catch (error: any) {
    console.error('Error fetching auctions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch auctions', details: error.message },
      { status: 500 }
    );
  }
}

// POST /api/auctions - Create a new auction
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const data = await request.json();
    
    // Check KYC status
    const user = await User.findById(session.user.id);
    if (!user || user.kycStatus !== 'approved') {
      return NextResponse.json(
        { error: 'KYC verification required. Please complete your KYC verification to create auctions.' },
        { status: 403 }
      );
    }
    
    // Validate required fields
    if (!data.bakugan || !data.startingPrice || !data.bidStep || !data.startTime || !data.endTime) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate bidStep
    if (data.bidStep <= 0) {
      return NextResponse.json(
        { error: 'Bid step must be greater than 0' },
        { status: 400 }
      );
    }
    
    // Verify bakugan exists
    const bakugan = await Bakugan.findById(data.bakugan);
    if (!bakugan) {
      return NextResponse.json(
        { error: 'Bakugan not found' },
        { status: 404 }
      );
    }
    
    // Determine auction status based on start time
    const startTime = new Date(data.startTime);
    const now = new Date();
    const isStartingNow = Math.abs(startTime.getTime() - now.getTime()) < 60000; // Within 1 minute = starting now
    
    // Create new auction
    const auction = new Auction({
      bakugan: data.bakugan,
      seller: session.user.id,
      startingPrice: data.startingPrice,
      currentPrice: data.startingPrice, // Initially set to starting price
      bidStep: data.bidStep,
      startTime: startTime,
      endTime: new Date(data.endTime),
      status: isStartingNow ? 'active' : 'pending',
      bids: []
    });
    
    await auction.save();
    
    // Clear auction cache when new auction is created
    apiCache.clear();
    
    // Populate the auction with bakugan and seller details for the response
    const populatedAuction = await Auction.findById(auction._id)
      .populate('bakugan', 'names imageUrl element size currentPrice series specialProperties')
      .populate('seller', 'username name image');
    
    // Emit Ably event for new auction creation
    try {
      const channelName = getAuctionChannelName(auction._id.toString());
      const auctionChannel = ablyServer.channels.get(channelName);
      
      // Emit auction updated event with the new auction
      await auctionChannel.publish(AUCTION_UPDATE_EVENT, populatedAuction);
    } catch (ablyError) {
      console.error('Ably error when emitting new auction event:', ablyError);
      // Continue even if Ably emission fails
    }
    
    return NextResponse.json(populatedAuction, { status: 201 });
  } catch (error: any) {
    console.error('Error creating auction:', error);
    return NextResponse.json(
      { error: 'Failed to create auction', details: error.message },
      { status: 500 }
    );
  }
}
