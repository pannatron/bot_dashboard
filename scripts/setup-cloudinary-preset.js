const https = require('https');
const querystring = require('querystring');

// Cloudinary configuration from environment
const CLOUD_NAME = 'dqcmbxjrk';
const API_KEY = '261559147333386';
const API_SECRET = 'ksD5GZAPyD1UDZIUnkUBbC2tLys';

// Upload preset configuration
const presetData = {
  name: 'bakugan_videos',
  unsigned: true,
  resource_type: 'video',
  allowed_formats: 'mp4,mov,avi,webm,mkv',
  folder: 'bakugan/packaging-videos',
  use_filename: true,
  unique_filename: true,
  overwrite: false,
  auto_tagging: 0.7,
  tags: 'bakugan,packaging,post-auction',
  // Video transformations for optimization (applied automatically)
  transformation: 'q_auto:good,f_auto,vc_auto'
};

function createUploadPreset() {
  const postData = querystring.stringify(presetData);
  
  const options = {
    hostname: 'api.cloudinary.com',
    port: 443,
    path: `/v1_1/${CLOUD_NAME}/upload_presets`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(postData),
      'Authorization': `Basic ${Buffer.from(`${API_KEY}:${API_SECRET}`).toString('base64')}`
    }
  };

  const req = https.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      console.log('Response Status:', res.statusCode);
      console.log('Response Headers:', res.headers);
      
      try {
        const response = JSON.parse(data);
        if (res.statusCode === 200 || res.statusCode === 201) {
          console.log('✅ Upload preset created successfully!');
          console.log('Preset Name:', response.name);
          console.log('Settings:', JSON.stringify(response, null, 2));
        } else {
          console.error('❌ Failed to create upload preset');
          console.error('Error:', response);
        }
      } catch (error) {
        console.error('❌ Failed to parse response:', error);
        console.error('Raw response:', data);
      }
    });
  });

  req.on('error', (error) => {
    console.error('❌ Request error:', error);
  });

  req.write(postData);
  req.end();
}

// Check if preset already exists first
function checkPresetExists() {
  const options = {
    hostname: 'api.cloudinary.com',
    port: 443,
    path: `/v1_1/${CLOUD_NAME}/upload_presets/bakugan_videos`,
    method: 'GET',
    headers: {
      'Authorization': `Basic ${Buffer.from(`${API_KEY}:${API_SECRET}`).toString('base64')}`
    }
  };

  const req = https.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      if (res.statusCode === 200) {
        console.log('✅ Upload preset "bakugan_videos" already exists!');
        try {
          const response = JSON.parse(data);
          console.log('Current settings:', JSON.stringify(response, null, 2));
        } catch (error) {
          console.log('Preset exists but could not parse details');
        }
      } else if (res.statusCode === 404) {
        console.log('📝 Upload preset does not exist. Creating...');
        createUploadPreset();
      } else {
        console.error('❌ Error checking preset:', res.statusCode);
        console.error('Response:', data);
      }
    });
  });

  req.on('error', (error) => {
    console.error('❌ Request error:', error);
  });

  req.end();
}

console.log('🔍 Checking Cloudinary upload preset...');
console.log('Cloud Name:', CLOUD_NAME);
console.log('API Key:', API_KEY);
console.log('---');

checkPresetExists();
