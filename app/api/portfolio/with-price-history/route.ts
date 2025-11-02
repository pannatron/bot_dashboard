import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import connectDB from '@/app/lib/mongodb';
import Portfolio from '@/app/lib/models/Portfolio';
import Bakugan from '@/app/lib/models/Bakugan';
import PriceHistory from '@/app/lib/models/PriceHistory';

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic';

// GET /api/portfolio/with-price-history - Get user's portfolio with price history in one query
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    
    await connectDB();
    
    // Get all portfolio items for the user
    const portfolioItems = await Portfolio.find({ userId: session.user.email }).sort({ addedAt: -1 });
    
    // Get all bakugan IDs from the portfolio
    const bakuganIds = portfolioItems.map(item => item.bakuganId);
    
    // Fetch the bakugan details for all items in the portfolio
    const bakuganItems = await Bakugan.find({ _id: { $in: bakuganIds } });
    
    // Fetch price histories for all bakugan in one query
    const priceHistories = await PriceHistory.find({ 
      bakuganId: { $in: bakuganIds } 
    }).sort({ timestamp: -1 }).limit(1000); // Limit to recent entries
    
    // Group price histories by bakugan ID
    const priceHistoryMap: Record<string, any[]> = {};
    priceHistories.forEach(history => {
      const bakuganId = history.bakuganId.toString();
      if (!priceHistoryMap[bakuganId]) {
        priceHistoryMap[bakuganId] = [];
      }
      priceHistoryMap[bakuganId].push({
        timestamp: history.timestamp instanceof Date 
          ? history.timestamp.toISOString() 
          : typeof history.timestamp === 'string' 
            ? history.timestamp 
            : new Date(history.timestamp).toISOString(),
        price: history.price,
        notes: history.notes || '',
        referenceUri: history.referenceUri || '',
        difficultyOfObtaining: history.difficultyOfObtaining || 5
      });
    });
    
    // Map the bakugan details to the portfolio items with price history
    const portfolioWithDetails = portfolioItems.map(item => {
      const bakugan = bakuganItems.find(b => b._id.toString() === item.bakuganId);
      const bakuganId = item.bakuganId;
      
      return {
        portfolioId: item._id,
        addedAt: item.addedAt,
        notes: item.notes,
        quantity: item.quantity || 1,
        bakugan: bakugan || null,
        priceHistory: priceHistoryMap[bakuganId] || []
      };
    });
    
    const response = NextResponse.json({
      portfolioItems: portfolioWithDetails,
      priceHistories: priceHistoryMap
    });

    // Add caching headers
    response.headers.set('Cache-Control', 'private, max-age=300, stale-while-revalidate=60'); // 5 minutes cache, 1 minute stale-while-revalidate
    response.headers.set('ETag', `"portfolio-${session.user.email}-${Date.now()}"`);
    
    return response;
  } catch (error: any) {
    console.error('Error fetching portfolio with price history:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch portfolio' }, { status: 500 });
  }
}
