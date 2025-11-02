import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '../../../lib/mongodb';
import User from '../../../lib/models/User';
import TopupRequest from '../../../lib/models/TopupRequest';
import Transaction from '../../../lib/models/Transaction';
import { v2 as cloudinary } from 'cloudinary';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Helper function to upload file to Cloudinary
async function uploadToCloudinary(file: File, userId: string) {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        resource_type: 'auto',
        folder: 'topup-slips',
        public_id: `topup_slip_${userId}_${Date.now()}`,
      },
      (error: any, result: any) => {
        if (error) reject(error);
        else resolve(result);
      }
    ).end(buffer);
  });
}

export async function POST(request: NextRequest) {
  try {
    console.log('Starting topup request processing...');
    
    const session = await getServerSession(authOptions);
    console.log('Session check:', { hasSession: !!session, email: session?.user?.email });
    
    if (!session?.user?.email) {
      console.log('Unauthorized: No session or email');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('Connecting to database...');
    await connectDB();
    console.log('Database connected successfully');
    
    // Get user data
    console.log('Finding user with email:', session.user.email);
    const user = await User.findOne({ 
      email: session.user.email 
    });
    
    if (!user) {
      console.log('User not found for email:', session.user.email);
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    console.log('User found:', { id: user._id, email: user.email, kycStatus: user.kycStatus });

    // Check if user has approved KYC
    if (user.kycStatus !== 'approved') {
      console.log('KYC not approved, status:', user.kycStatus);
      return NextResponse.json({ 
        error: 'KYC verification required. Please complete your verification first.' 
      }, { status: 400 });
    }

    console.log('Parsing form data...');
    // Parse form data
    const formData = await request.formData();
    const amount = formData.get('amount') as string;
    const transferDate = formData.get('transferDate') as string;
    const slipFile = formData.get('slip') as File;

    console.log('Form data parsed:', { 
      amount, 
      transferDate, 
      hasSlipFile: !!slipFile,
      slipFileName: slipFile?.name,
      slipFileSize: slipFile?.size 
    });

    // Validate required fields
    if (!amount || !transferDate || !slipFile) {
      console.log('Missing required fields:', { amount: !!amount, transferDate: !!transferDate, slipFile: !!slipFile });
      return NextResponse.json({ 
        error: 'Missing required fields: amount, transferDate, and slip file' 
      }, { status: 400 });
    }

    // Validate amount
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      console.log('Invalid amount:', amount);
      return NextResponse.json({ 
        error: 'Invalid amount' 
      }, { status: 400 });
    }

    if (amountNum < 100) {
      console.log('Amount too small:', amountNum);
      return NextResponse.json({ 
        error: 'Minimum top-up amount is 100 THB' 
      }, { status: 400 });
    }

    // Validate transfer date
    const transferDateTime = new Date(transferDate);
    if (isNaN(transferDateTime.getTime())) {
      console.log('Invalid transfer date:', transferDate);
      return NextResponse.json({ 
        error: 'Invalid transfer date' 
      }, { status: 400 });
    }

    // Check if transfer date is not in the future
    if (transferDateTime > new Date()) {
      console.log('Transfer date in future:', transferDateTime);
      return NextResponse.json({ 
        error: 'Transfer date cannot be in the future' 
      }, { status: 400 });
    }

    // Validate file
    if (!slipFile || !slipFile.type.startsWith('image/')) {
      console.log('Invalid file type:', slipFile?.type);
      return NextResponse.json({ 
        error: 'Only image files are allowed' 
      }, { status: 400 });
    }

    // Check file size (max 5MB)
    if (slipFile.size > 5 * 1024 * 1024) {
      console.log('File too large:', slipFile.size);
      return NextResponse.json({ 
        error: 'File size must be less than 5MB' 
      }, { status: 400 });
    }

    console.log('Uploading file to Cloudinary...');
    // Upload file to Cloudinary
    let uploadResult;
    try {
      uploadResult = await uploadToCloudinary(slipFile, user._id.toString());
      console.log('File uploaded to Cloudinary successfully:', uploadResult);
    } catch (uploadError) {
      console.error('Cloudinary upload error:', uploadError);
      return NextResponse.json({ 
        error: 'Failed to upload file' 
      }, { status: 500 });
    }

    const cloudinaryResult = uploadResult as any;
    const slipUrl = cloudinaryResult.secure_url;
    const fileName = cloudinaryResult.public_id;

    console.log('Creating topup request record...');
    // Create topup request record
    const topupRequestData = {
      userId: user._id,
      userEmail: user.email,
      userName: user.name || user.username || 'Unknown',
      userBankInfo: {
        bankName: user.bankName || null,
        accountName: user.accountName || null,
        accountNumber: user.accountNumber || null,
        branchName: user.branchName || null
      },
      amount: amountNum,
      transferDate: transferDateTime,
      slipFileName: fileName,
      slipPath: slipUrl,
      status: 'pending',
      adminNotes: null,
      processedBy: null,
      processedAt: null
    };

    console.log('Topup request data:', topupRequestData);

    const topupRequest = new TopupRequest(topupRequestData);
    const savedTopupRequest = await topupRequest.save();
    console.log('Topup request saved:', savedTopupRequest._id);

    console.log('Creating transaction record...');
    // Create transaction record for tracking
    const transactionData = {
      user: user._id,
      type: 'topup_request',
      amount: amountNum,
      status: 'pending',
      description: `Top-up request for ${amountNum} THB`,
      metadata: {
        topupRequestId: savedTopupRequest._id,
        transferDate: transferDateTime,
        slipFileName: fileName
      }
    };

    console.log('Transaction data:', transactionData);
    const transaction = new Transaction(transactionData);
    await transaction.save();
    console.log('Transaction saved successfully');

    console.log('Topup request completed successfully');
    return NextResponse.json({
      success: true,
      message: 'Top-up request submitted successfully',
      requestId: savedTopupRequest._id
    });

  } catch (error: any) {
    console.error('Top-up request error:', {
      message: error?.message || 'Unknown error',
      stack: error?.stack || 'No stack trace',
      name: error?.name || 'Unknown'
    });
    
    // Return more specific error messages in development
    const isDevelopment = process.env.NODE_ENV === 'development';
    return NextResponse.json(
      { 
        error: isDevelopment ? `Internal server error: ${error?.message || 'Unknown error'}` : 'Internal server error',
        ...(isDevelopment && { details: error?.stack })
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    // Get user data
    const user = await User.findOne({ 
      email: session.user.email 
    });
    
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get user's topup requests
    const topupRequests = await TopupRequest.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      requests: topupRequests
    });

  } catch (error) {
    console.error('Get topup requests error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
