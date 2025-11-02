export interface KYCData {
  kycStatus: 'pending' | 'submitted' | 'approved' | 'rejected';
  kycDocumentUrl?: string;
  kycBankDocumentUrl?: string;
  kycSubmittedAt?: string;
  kycReviewedAt?: string;
  kycRejectionReason?: string;
  kycStep?: number;
  bankName?: string;
  branchName?: string;
  accountName?: string;
  accountNumber?: string;
}

export interface Message {
  type: 'error' | 'success' | '';
  text: string;
}

export interface BankInfo {
  bankName: string;
  branchName: string;
  accountName: string;
  accountNumber: string;
}

export interface BankData {
  name: string;
  logo: string;
  code: string;
}

export interface KYCHookReturn {
  kycData: KYCData;
  loading: boolean;
  uploading: boolean;
  message: Message;
  selectedIdentityFile: File | null;
  selectedBankFile: File | null;
  bankInfo: BankInfo;
  currentStep: number;
  setSelectedIdentityFile: (file: File | null) => void;
  setSelectedBankFile: (file: File | null) => void;
  setBankInfo: (bankInfo: BankInfo) => void;
  setMessage: (message: Message) => void;
  handleFileSelect: (file: File, documentType: 'identity' | 'bank') => void;
  handleSubmitIdentityDocument: () => Promise<void>;
  handleSubmitBankVerification: () => Promise<void>;
  handleSubmitAllDocuments: () => Promise<void>;
  handleNextStep: () => void;
  handlePreviousStep: () => void;
  fetchKYCStatus: () => Promise<void>;
}

export const THAI_BANKS: BankData[] = [
  {
    name: 'Bangkok Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/BBL.png',
    code: 'BBL'
  },
  {
    name: 'Kasikornbank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/KBANK.png',
    code: 'KBANK'
  },
  {
    name: 'Siam Commercial Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/SCB.png',
    code: 'SCB'
  },
  {
    name: 'Krung Thai Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/KTB.png',
    code: 'KTB'
  },
  {
    name: 'Bank of Ayudhya',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/BAY.png',
    code: 'BAY'
  },
  {
    name: 'TMBThanachart Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/TTB.png',
    code: 'TTB'
  },
  {
    name: 'Government Savings Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/GSB.png',
    code: 'GSB'
  },
  {
    name: 'Kiatnakin Phatra Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/KKP.png',
    code: 'KKP'
  },
  {
    name: 'CIMB Thai Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/CIMB.png',
    code: 'CIMB'
  },
  {
    name: 'Tisco Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/TISCO.png',
    code: 'TISCO'
  },
  {
    name: 'United Overseas Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/UOB.png',
    code: 'UOB'
  },
  {
    name: 'Standard Chartered Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/SCB.png',
    code: 'SC'
  },
  {
    name: 'ICBC Thai Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/ICBC.png',
    code: 'ICBC'
  },
  {
    name: 'Land and Houses Bank',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/LHB.png',
    code: 'LHB'
  },
  {
    name: 'Islamic Bank of Thailand',
    logo: 'https://raw.githubusercontent.com/casperstack/thai-banks-logo/master/icons/IBANK.png',
    code: 'IBANK'
  }
] as const;

export const BANK_NAMES = THAI_BANKS.map(bank => bank.name);
