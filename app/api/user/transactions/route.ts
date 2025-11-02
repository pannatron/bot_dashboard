import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongodb';
import Transaction from '@/app/lib/models/Transaction';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import mongoose from 'mongoose';

export const dynamic = 'force-dynamic';

// GET /api/user/transactions - Get user's transaction history
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session || !session.user || !session.user.id) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const type = searchParams.get('type');
    const status = searchParams.get('status');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const exportCsv = searchParams.get('export') === 'csv';
    
    // Build query - Convert user ID to ObjectId to ensure proper matching
    const query: any = { user: new mongoose.Types.ObjectId(session.user.id) };
    
    if (type) {
      // Support multiple types separated by comma
      const types = type.split(',').map(t => t.trim());
      if (types.length > 1) {
        query.type = { $in: types };
      } else {
        query.type = type;
      }
    }
    
    if (status) {
      query.status = status;
    }
    
    // Date range filter
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        // Add one day to include the entire end date
        const endDateTime = new Date(endDate);
        endDateTime.setDate(endDateTime.getDate() + 1);
        query.createdAt.$lt = endDateTime;
      }
    }
    
    // For CSV export, get all matching transactions without pagination
    if (exportCsv) {
      const allTransactions = await Transaction.find(query)
        .populate('auction', 'bakugan currentPrice status')
        .populate('relatedAuction', 'bakugan currentPrice status')
        .populate({
          path: 'auction',
          populate: {
            path: 'bakugan',
            select: 'name series element'
          }
        })
        .populate({
          path: 'relatedAuction',
          populate: {
            path: 'bakugan',
            select: 'name series element'
          }
        })
        .sort({ createdAt: -1 });
      
      // Generate CSV
      const csvRows = [
        ['Date', 'Type', 'Description', 'Amount (฿)', 'Status', 'Auction/Item', 'Balance Change']
      ];
      
      allTransactions.forEach((transaction: any) => {
        const date = new Date(transaction.createdAt).toLocaleString('th-TH');
        const type = getTransactionTypeDisplay(transaction.type);
        const description = transaction.description;
        const amount = Math.abs(transaction.amount).toFixed(2);
        const status = transaction.status;
        const auctionInfo = transaction.auction?.bakugan?.name || transaction.relatedAuction?.bakugan?.name || '-';
        const balanceChange = (
          transaction.type === 'bid_refund' || 
          transaction.type === 'bid_loss_refund' || 
          transaction.type === 'payment_received' || 
          transaction.type === 'topup' ||
          transaction.type === 'auction_completed' ||
          transaction.type === 'seller_payout'
        ) ? `+${amount}` : `-${amount}`;
        
        csvRows.push([
          date,
          type,
          description,
          amount,
          status,
          auctionInfo,
          balanceChange
        ]);
      });
      
      const csvContent = csvRows.map(row => 
        row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      ).join('\n');
      
      // Return CSV file
      return new NextResponse(csvContent, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="transactions_${new Date().toISOString().split('T')[0]}.csv"`,
        },
      });
    }
    
    // Calculate pagination
    const skip = (page - 1) * limit;
    
    // Get transactions with pagination
    const transactions = await Transaction.find(query)
      .populate('auction', 'bakugan currentPrice status')
      .populate('relatedAuction', 'bakugan currentPrice status')
      .populate({
        path: 'auction',
        populate: {
          path: 'bakugan',
          select: 'name series element'
        }
      })
      .populate({
        path: 'relatedAuction',
        populate: {
          path: 'bakugan',
          select: 'name series element'
        }
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    // Get total count for pagination
    const totalCount = await Transaction.countDocuments(query);
    const totalPages = Math.ceil(totalCount / limit);
    
    return NextResponse.json({
      transactions,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (error: any) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch transactions', details: error.message },
      { status: 500 }
    );
  }
}

// Helper function to get transaction type display name
function getTransactionTypeDisplay(type: string): string {
  switch (type) {
    case 'bid_deposit': return 'Bid Deposit';
    case 'bid_refund': return 'Bid Refund';
    case 'bid_loss_refund': return 'Bid Loss Refund';
    case 'payment_received': return 'Payment Received';
    case 'payment': return 'Final Payment';
    case 'deposit': return 'Deposit';
    case 'withdraw': return 'Withdraw';
    case 'topup': return 'Top Up (Deposit)';
    case 'topup_request': return 'Top Up Request';
    case 'auction_completed': return 'Sale Amount Received';
    case 'platform_fee': return 'Platform Fee';
    case 'seller_payout': return 'Seller Payout';
    case 'blindbox_purchase': return 'Blind Box Purchase';
    default: return type;
  }
}
