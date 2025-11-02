import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '../../../lib/mongodb';
import User from '../../../lib/models/User';
import { v2 as cloudinary } from 'cloudinary';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// GET - Get user's KYC status
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      kycStatus: user.kycStatus,
      kycDocumentUrl: user.kycDocumentUrl,
      kycBankDocumentUrl: user.kycBankDocumentUrl,
      kycSubmittedAt: user.kycSubmittedAt,
      kycReviewedAt: user.kycReviewedAt,
      kycRejectionReason: user.kycRejectionReason,
      kycStep: user.kycStep || 1,
      bankName: user.bankName,
      branchName: user.branchName,
      accountName: user.accountName,
      accountNumber: user.accountNumber,
    });
  } catch (error) {
    console.error('Error fetching KYC status:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Helper function to upload file to Cloudinary
async function uploadToCloudinary(file: File, documentType: string, userId: string) {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        resource_type: 'auto',
        folder: `kyc-documents/${documentType}`,
        public_id: `kyc_${documentType}_${userId}_${Date.now()}`,
      },
      (error: any, result: any) => {
        if (error) reject(error);
        else resolve(result);
      }
    ).end(buffer);
  });
}

// Helper function to validate file
function validateFile(file: File) {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Invalid file type. Only JPEG, PNG, and PDF files are allowed.');
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File size too large. Maximum size is 5MB.');
  }
}

// POST - Submit KYC document
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const documentType = formData.get('documentType') as string || 'identity';
    const step = formData.get('step') as string || '1';
    
    // Get bank information
    const bankName = formData.get('bankName') as string;
    const branchName = formData.get('branchName') as string;
    const accountName = formData.get('accountName') as string;
    const accountNumber = formData.get('accountNumber') as string;

    await connectDB();
    
    const user = await User.findOne({ email: session.user.email });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if user already has approved KYC
    if (user.kycStatus === 'approved') {
      return NextResponse.json({ 
        error: 'KYC already approved' 
      }, { status: 400 });
    }

    // Handle different document submission types
    if (documentType === 'both') {
      // Handle submission of both documents together
      const identityFile = formData.get('identityDocument') as File;
      const bankFile = formData.get('bankDocument') as File;

      if (!identityFile || !bankFile) {
        return NextResponse.json({ 
          error: 'Both identity and bank documents are required' 
        }, { status: 400 });
      }

      if (!bankName || !branchName || !accountName || !accountNumber) {
        return NextResponse.json({ 
          error: 'All bank information fields are required' 
        }, { status: 400 });
      }

      // Validate both files
      try {
        validateFile(identityFile);
        validateFile(bankFile);
      } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      // Upload both files to Cloudinary
      const [identityResult, bankResult] = await Promise.all([
        uploadToCloudinary(identityFile, 'identity', user._id.toString()),
        uploadToCloudinary(bankFile, 'bank', user._id.toString())
      ]);

      const identityCloudinaryResult = identityResult as any;
      const bankCloudinaryResult = bankResult as any;

      // Update user with both documents and bank info
      user.kycDocumentUrl = identityCloudinaryResult.secure_url;
      user.kycBankDocumentUrl = bankCloudinaryResult.secure_url;
      user.bankName = bankName;
      user.branchName = branchName;
      user.accountName = accountName;
      user.accountNumber = accountNumber;
      user.kycStatus = 'submitted';
      user.kycSubmittedAt = new Date();
      user.kycStep = 2;

      // Clear previous review data
      user.kycReviewedAt = undefined;
      user.kycRejectionReason = undefined;

      await user.save();

      return NextResponse.json({
        message: 'All documents submitted successfully',
        kycStatus: user.kycStatus,
        kycStep: user.kycStep,
        kycDocumentUrl: user.kycDocumentUrl,
        kycBankDocumentUrl: user.kycBankDocumentUrl,
        kycSubmittedAt: user.kycSubmittedAt,
        bankName: user.bankName,
        branchName: user.branchName,
        accountName: user.accountName,
        accountNumber: user.accountNumber,
      });

    } else {
      // Handle single document submission (existing logic)
      const file = formData.get('document') as File;
      
      if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      }

      // Validate document type
      if (!['identity', 'bank'].includes(documentType)) {
        return NextResponse.json({ 
          error: 'Invalid document type. Must be either "identity" or "bank".' 
        }, { status: 400 });
      }

      // Validate file
      try {
        validateFile(file);
      } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      // Validate bank information for step 2
      if (step === '2' && documentType === 'bank') {
        if (!bankName || !branchName || !accountName || !accountNumber) {
          return NextResponse.json({ 
            error: 'All bank information fields are required for bank verification.' 
          }, { status: 400 });
        }
      }

      // Upload to Cloudinary
      const uploadResult = await uploadToCloudinary(file, documentType, user._id.toString());
      const cloudinaryResult = uploadResult as any;

      // Update user's KYC information based on document type and step
      if (documentType === 'identity' && step === '1') {
        user.kycDocumentUrl = cloudinaryResult.secure_url;
        user.kycStep = 2; // Move to step 2 after identity document is uploaded
        user.kycStatus = 'pending'; // Keep as pending until both steps are complete
      } else if (documentType === 'bank' && step === '2') {
        user.kycBankDocumentUrl = cloudinaryResult.secure_url;
        
        // Save bank information
        user.bankName = bankName;
        user.branchName = branchName;
        user.accountName = accountName;
        user.accountNumber = accountNumber;
        
        // Mark as submitted if both documents are now uploaded
        if (user.kycDocumentUrl && user.kycBankDocumentUrl) {
          user.kycStatus = 'submitted';
          user.kycSubmittedAt = new Date();
        }
      }

      // Clear previous review data when new documents are uploaded
      user.kycReviewedAt = undefined;
      user.kycRejectionReason = undefined;
      
      await user.save();

      return NextResponse.json({
        message: `${documentType === 'identity' ? 'Identity' : 'Bank'} document submitted successfully`,
        kycStatus: user.kycStatus,
        kycStep: user.kycStep,
        kycDocumentUrl: user.kycDocumentUrl,
        kycBankDocumentUrl: user.kycBankDocumentUrl,
        kycSubmittedAt: user.kycSubmittedAt,
        bankName: user.bankName,
        branchName: user.branchName,
        accountName: user.accountName,
        accountNumber: user.accountNumber,
      });
    }
  } catch (error) {
    console.error('Error submitting KYC:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
