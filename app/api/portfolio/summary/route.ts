import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/app/lib/mongodb';
import Portfolio from '@/app/lib/models/Portfolio';
import Bakugan from '@/app/lib/models/Bakugan';

// GET /api/portfolio/summary - Get portfolio summary data (all items for calculations)
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    
    await connectDB();
    
    // Get all portfolio items for the user (no pagination for summary calculations)
    const portfolioItems = await Portfolio.find({ userId: session.user.email });
    
    // Get all bakugan IDs from the portfolio
    const bakuganIds = portfolioItems.map(item => item.bakuganId);
    
    // Fetch the bakugan details for all items in the portfolio
    const bakuganItems = await Bakugan.find({ _id: { $in: bakuganIds } });
    
    // Map the bakugan details to the portfolio items
    const portfolioWithDetails = portfolioItems.map(item => {
      const bakugan = bakuganItems.find(b => b._id.toString() === item.bakuganId);
      return {
        portfolioId: item._id,
        addedAt: item.addedAt,
        notes: item.notes,
        quantity: item.quantity || 1,
        bakugan: bakugan || null
      };
    }).filter(item => item.bakugan !== null); // Filter out items without bakugan data
    
    // Calculate summary statistics
    const totalItems = portfolioWithDetails.length;
    const totalQuantity = portfolioWithDetails.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const totalValue = portfolioWithDetails.reduce((sum, item) => {
      return sum + (item.bakugan?.currentPrice || 0) * (item.quantity || 1);
    }, 0);
    const averageValue = totalItems > 0 ? totalValue / totalItems : 0;
    
    return NextResponse.json({
      summary: {
        totalItems,
        totalQuantity,
        totalValue,
        averageValue
      },
      items: portfolioWithDetails
    });
  } catch (error: any) {
    console.error('Error fetching portfolio summary:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch portfolio summary' }, { status: 500 });
  }
}
