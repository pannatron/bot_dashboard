import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Bakugan from '@/app/lib/models/Bakugan';
import mongoose from 'mongoose';
import { verifyAuth, unauthorized, forbidden } from '@/app/lib/auth';
import PriceHistory from '@/app/lib/models/PriceHistory';
import { updateCurrentPrice } from '@/app/lib/utils/updateCurrentPrice';

// GET /api/bakugan - Get all Bakugan items or search by name
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    
    // Get all search parameters
    const { searchParams } = new URL(request.url);
    const searchQuery = searchParams.get('search');
    const sizeParam = searchParams.get('size');
    const elementParam = searchParams.get('element');
    const bakutechParam = searchParams.get('bakutech');
    const excludeSizeParam = searchParams.get('excludeSize');
    const specialPropertiesParam = searchParams.get('specialProperties');
    const seriesParam = searchParams.get('series');
    const minPriceParam = searchParams.get('minPrice');
    const maxPriceParam = searchParams.get('maxPrice');
    
    // Add pagination parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;
    
    // Build the query
    const query: any = {};
    
    // Add search query if provided
    if (searchQuery) {
      query.names = { $regex: searchQuery, $options: 'i' };
    }
    
    // Add size and element to query if provided
    if (sizeParam) {
      query.size = sizeParam;
    }
    
    if (elementParam) {
      query.element = elementParam;
    }
    
    // If bakutech=true, filter to only show B3 size
    if (bakutechParam === 'true') {
      query.size = 'B3';
    }
    
    // If excludeSize is provided, exclude that size
    if (excludeSizeParam) {
      query.size = { $ne: excludeSizeParam };
    }
    
    // Add special properties filter if provided
    if (specialPropertiesParam) {
      query.specialProperties = specialPropertiesParam;
    }
    
    // Add series filter if provided
    if (seriesParam) {
      query.series = seriesParam;
    }
    
    // Add price range filters if provided - now using currentPrice directly
    if (minPriceParam || maxPriceParam) {
      query.currentPrice = {};
      
      if (minPriceParam) {
        query.currentPrice.$gte = parseFloat(minPriceParam);
      }
      
      if (maxPriceParam) {
        query.currentPrice.$lte = parseFloat(maxPriceParam);
      }
    }
    
    // Use lean() for better performance and only select needed fields
    // Apply pagination at database level for better performance
    const bakuganItems: any[] = await Bakugan.find(query)
      .select('_id names size element specialProperties series imageUrl currentPrice referenceUri createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    
    // Get total count for pagination
    const totalCount = await Bakugan.countDocuments(query);
    
    return NextResponse.json({
      items: bakuganItems,
      pagination: {
        total: totalCount,
        page,
        limit,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error: any) {
    console.error('Error fetching Bakugan items:', error);
    return NextResponse.json(
      { error: 'Failed to fetch Bakugan items', details: error.message },
      { status: 500 }
    );
  }
}

// POST /api/bakugan - Create a new Bakugan item
export async function POST(request: NextRequest) {
  try {
    // Authentication check removed - anyone can add Bakugan now

    const body = await request.json();
    const { 
      names, 
      size, 
      element, 
      specialProperties, 
      series,
      imageUrl, 
      currentPrice,
      referenceUri,
      date,
      difficultyOfObtaining
    } = body;

    if (!names || !size || !element || currentPrice === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    await connectDB();
    
// Check if Bakugan with the same primary name, size, and element already exists
const existingBakugan = await Bakugan.findOne({ 
  $and: [
    { 
      $or: [
        { 'names.0': names[0] },
        { name: names[0] } // For backward compatibility with old schema
      ]
    },
    { size: size },
    { element: element }
  ]
});

// If Bakugan with the same name, size, and element exists, update its price and add to price history
if (existingBakugan) {
  // Update the current price and reference URI if provided
  existingBakugan.currentPrice = currentPrice;
  if (referenceUri) {
    existingBakugan.referenceUri = referenceUri;
  }
  
  // Update the date if provided
  if (date) {
    // Use the date string directly without converting to a Date object
    existingBakugan.date = date;
  }
  
  // Update difficulty of obtaining if provided
  if (difficultyOfObtaining !== undefined) {
    // Ensure it's between 1 and 10
    existingBakugan.difficultyOfObtaining = Math.min(Math.max(Math.round(difficultyOfObtaining), 1), 10);
  }
  
  await existingBakugan.save();

  // Add to price history
  // Always use the date provided by the client
  console.log('Original date from client:', date);
  
  await PriceHistory.create({
    bakuganId: existingBakugan._id,
    price: currentPrice,
    timestamp: date, // Use the date directly as provided by the client
    notes: '', // Remove the "Price updated via Add form" note
    referenceUri: referenceUri || '',
    difficultyOfObtaining: difficultyOfObtaining !== undefined ? 
      Math.min(Math.max(Math.round(difficultyOfObtaining), 1), 10) : existingBakugan.difficultyOfObtaining || 5,
  });

  // Update current price from latest price history
  await updateCurrentPrice(existingBakugan._id.toString());

  return NextResponse.json({
    message: 'Bakugan price updated successfully',
    bakugan: existingBakugan
  });
}

    // Create new Bakugan
    // Always use the date provided by the client
    if (!date) {
      console.error('Date is missing in request body:', body);
      return NextResponse.json(
        { error: 'Date is required' },
        { status: 400 }
      );
    }
    
    console.log('Original date for new Bakugan:', date);
    console.log('Request body:', JSON.stringify(body));
    
    const newBakugan = await Bakugan.create({
      names,
      size,
      element,
      specialProperties: specialProperties || 'Normal',
      series: series || '',
      imageUrl: imageUrl || '',
      currentPrice,
      referenceUri: referenceUri || '',
      date: date, // Use the provided date directly
      difficultyOfObtaining: difficultyOfObtaining !== undefined ? 
        Math.min(Math.max(Math.round(difficultyOfObtaining), 1), 10) : 5, // Default to 5 if not provided
    });

    // Create initial price history entry for the new Bakugan
    await PriceHistory.create({
      bakuganId: newBakugan._id,
      price: currentPrice,
      timestamp: date, // Use the date directly as provided by the client
      notes: 'Initial price',
      referenceUri: referenceUri || '',
      difficultyOfObtaining: difficultyOfObtaining !== undefined ? 
        Math.min(Math.max(Math.round(difficultyOfObtaining), 1), 10) : 5, // Default to 5 if not provided
    });

    // Update current price from latest price history
    await updateCurrentPrice(newBakugan._id.toString());

    return NextResponse.json(newBakugan, { status: 201 });
  } catch (error: any) {
    console.error('Error creating Bakugan item:', error);
    return NextResponse.json(
      { error: 'Failed to create Bakugan item', details: error.message },
      { status: 500 }
    );
  }
}
