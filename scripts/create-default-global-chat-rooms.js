const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

const GlobalChatRoomSchema = new mongoose.Schema({
  name: String,
  nameEn: String,
  nameTh: String,
  description: String,
  language: String,
  isActive: Boolean,
  icon: String,
  color: String
}, { timestamps: true });

const GlobalChatRoom = mongoose.models.GlobalChatRoom || mongoose.model('GlobalChatRoom', GlobalChatRoomSchema);

const defaultRooms = [
  {
    name: 'thai-global',
    nameEn: 'Thai Global',
    nameTh: 'ห้องแชทไทย',
    description: 'Global chat room for Thai community',
    language: 'th',
    isActive: true,
    icon: '🇹🇭',
    color: '#EC4899'
  },
  {
    name: 'english-global',
    nameEn: 'English Global',
    nameTh: 'ห้องแชทอังกฤษ',
    description: 'Global chat room for English speakers',
    language: 'en',
    isActive: true,
    icon: '🌏',
    color: '#3B82F6'
  },
  {
    name: 'trade-chat',
    nameEn: 'Trade Chat',
    nameTh: 'ห้องแชทเทรด',
    description: 'Chat room for trading discussions',
    language: 'global',
    isActive: true,
    icon: '💰',
    color: '#10B981'
  },
  {
    name: 'bakugan-discussion',
    nameEn: 'Bakugan Discussion',
    nameTh: 'ห้องสนทนาบาคุกัน',
    description: 'General Bakugan discussion room',
    language: 'global',
    isActive: true,
    icon: '🐉',
    color: '#F59E0B'
  }
];

async function createDefaultRooms() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    console.log('Creating default global chat rooms...');
    
    for (const roomData of defaultRooms) {
      // Check if room already exists
      const existing = await GlobalChatRoom.findOne({ name: roomData.name });
      
      if (existing) {
        console.log(`Room "${roomData.name}" already exists, skipping...`);
        continue;
      }

      const room = await GlobalChatRoom.create(roomData);
      console.log(`✓ Created room: ${room.nameEn} (${room.name})`);
    }

    console.log('\nAll default rooms created successfully!');
    console.log('\nRoom list:');
    const rooms = await GlobalChatRoom.find({ isActive: true });
    rooms.forEach(room => {
      console.log(`  ${room.icon} ${room.nameEn} (${room.nameTh}) - ${room._id}`);
    });

  } catch (error) {
    console.error('Error creating default rooms:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

createDefaultRooms();
