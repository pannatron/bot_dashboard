import mongoose from 'mongoose';

export interface IGlobalChatRoom {
  _id: string;
  name: string;
  nameEn: string;
  nameTh: string;
  description: string;
  language: 'th' | 'en' | 'global';
  isActive: boolean;
  icon?: string;
  color?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GlobalChatRoomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  nameEn: {
    type: String,
    required: true
  },
  nameTh: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  language: {
    type: String,
    enum: ['th', 'en', 'global'],
    default: 'global'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  icon: {
    type: String,
    default: '🌐'
  },
  color: {
    type: String,
    default: '#3B82F6'
  }
}, {
  timestamps: true
});

export default mongoose.models.GlobalChatRoom || mongoose.model('GlobalChatRoom', GlobalChatRoomSchema);
