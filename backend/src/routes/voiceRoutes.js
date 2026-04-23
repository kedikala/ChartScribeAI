const express = require('express');
const multer = require('multer');
const { generateSOAPFromAudio } = require('../controllers/voiceController');

const router = express.Router();

// Configure multer for audio file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error('Only audio files are allowed'), false);
    }
  }
});

// POST /api/voice/soap/:patientId - Generate SOAP notes from audio
router.post('/soap/:patientId', upload.single('audio'), generateSOAPFromAudio);

module.exports = router;
