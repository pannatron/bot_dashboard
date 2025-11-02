import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import dbConnect from '@/app/lib/mongodb';
import PostAuction from '@/app/lib/models/PostAuction';
import PostBlindBox from '@/app/lib/models/PostBlindBox';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'all'; // 'auction', 'blindbox', or 'all'
    const role = searchParams.get('role') || 'all'; // 'buyer', 'seller', 'creator', or 'all'
    const status = searchParams.get('status') || ''; // filter by status

    const userId = session.user.id;
    const orders: any[] = [];

    // Fetch Auction Orders
    if (type === 'auction' || type === 'all') {
      let auctionQuery: any = {};
      
      if (role === 'buyer') {
        auctionQuery.buyer = userId;
      } else if (role === 'seller') {
        auctionQuery.seller = userId;
      } else if (role === 'all') {
        auctionQuery.$or = [{ buyer: userId }, { seller: userId }];
      }
      
      if (status) {
        auctionQuery.status = status;
      }

      const postAuctions = await PostAuction.find(auctionQuery)
        .populate('auction')
        .populate('buyer', 'name username email')
        .populate('seller', 'name username email')
        .sort({ createdAt: -1 })
        .lean();

      const auctionOrders = postAuctions.map((pa: any) => ({
        _id: pa._id,
        type: 'auction',
        order: pa,
        userRole: pa.buyer._id.toString() === userId ? 'buyer' : 'seller',
        createdAt: pa.createdAt,
        status: pa.status,
      }));

      orders.push(...auctionOrders);
    }

    // Fetch BlindBox Orders
    if (type === 'blindbox' || type === 'all') {
      let blindBoxQuery: any = {};
      
      if (role === 'creator') {
        blindBoxQuery.creator = userId;
      } else if (role === 'buyer' || role === 'all') {
        // For buyers, find PostBlindBox where user is in shipments
        const postBlindBoxes = await PostBlindBox.find({
          'shipments.userId': userId
        })
          .populate('blindBox')
          .populate('creator', 'name username email')
          .populate('shipments.userId', 'name username email')
          .sort({ createdAt: -1 })
          .lean();

        const blindBoxOrders = postBlindBoxes.map((pbb: any) => {
          // Filter shipments for this user
          const userShipments = pbb.shipments.filter(
            (s: any) => s.userId._id.toString() === userId
          );

          // Apply status filter if provided
          const filteredShipments = status 
            ? userShipments.filter((s: any) => s.status === status)
            : userShipments;

          if (filteredShipments.length === 0 && status) {
            return null;
          }

          return {
            _id: pbb._id,
            type: 'blindbox',
            order: {
              ...pbb,
              shipments: filteredShipments.length > 0 ? filteredShipments : userShipments,
            },
            userRole: 'buyer',
            createdAt: pbb.createdAt,
            status: userShipments[0]?.status || 'payment_confirmed',
          };
        }).filter(Boolean);

        orders.push(...blindBoxOrders);
      }

      // For creators
      if (role === 'creator' || (role === 'all' && type !== 'all')) {
        const creatorPostBlindBoxes = await PostBlindBox.find({ creator: userId })
          .populate('blindBox')
          .populate('creator', 'name username email')
          .populate('shipments.userId', 'name username email')
          .sort({ createdAt: -1 })
          .lean();

        const creatorOrders = creatorPostBlindBoxes.map((pbb: any) => {
          // Apply status filter if provided
          let shipments = pbb.shipments;
          if (status) {
            shipments = shipments.filter((s: any) => s.status === status);
            if (shipments.length === 0) {
              return null;
            }
          }

          return {
            _id: pbb._id,
            type: 'blindbox',
            order: {
              ...pbb,
              shipments: status ? shipments : pbb.shipments,
            },
            userRole: 'creator',
            createdAt: pbb.createdAt,
            status: 'multiple', // Creator has multiple shipments
          };
        }).filter(Boolean);

        orders.push(...creatorOrders);
      }
    }

    // Define priority for each status based on user role
    const buyerPriority: Record<string, number> = {
      disputed: 1,         // ⚠️ มีข้อพิพาท - ต้องแก้ไขด่วนที่สุด
      payment_pending: 2,  // 💰 ต้องจ่ายเงิน
      payment_confirmed: 3, // รอจัดส่ง
      shipped: 4,          // กำลังจัดส่ง
      delivered: 5,        // ส่งถึงแล้ว
      completed: 6,        // ✅ เสร็จสิ้นแล้ว
      cancelled: 7,        // ❌ ยกเลิกแล้ว
      multiple: 8,         // Multiple shipments (for blindbox)
    };

    const sellerPriority: Record<string, number> = {
      disputed: 1,         // ⚠️ มีข้อพิพาท - ต้องแก้ไขด่วนที่สุด
      payment_confirmed: 2, // 📦 ต้องจัดส่งด่วน
      shipped: 3,          // กำลังจัดส่ง ต้องติดตาม
      delivered: 4,        // ส่งถึงแล้ว
      completed: 5,        // ✅ เสร็จสิ้นแล้ว
      payment_pending: 6,  // รอผู้ซื้อจ่าย
      cancelled: 7,        // ❌ ยกเลิกแล้ว
      multiple: 2,         // Multiple shipments (treat like payment_confirmed for creators)
    };

    // Sort orders by status priority (based on user role) then by creation date
    orders.sort((a, b) => {
      // Determine priority map based on user role
      const priorityMap = a.userRole === 'buyer' ? buyerPriority : sellerPriority;
      
      const priorityA = priorityMap[a.status] || 999;
      const priorityB = priorityMap[b.status] || 999;
      
      // First sort by priority
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
      
      // If same priority, sort by creation date (newest first)
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return NextResponse.json({ orders, success: true });
  } catch (error: any) {
    console.error('Error fetching orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders', details: error.message },
      { status: 500 }
    );
  }
}
