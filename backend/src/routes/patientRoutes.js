const express = require('express');
const patientController = require('../controllers/patientController');

const router = express.Router();

// Search for patients
router.get('/search', patientController.searchPatients);

// Get patient by ID
router.get('/:id', patientController.getPatientById);

// Get patient conditions
router.get('/:id/conditions', patientController.getPatientConditions);

// Get patient medications
router.get('/:id/medications', patientController.getPatientMedications);

// Get patient lab results
router.get('/:id/observations', patientController.getPatientObservations);

// Get patient allergies
router.get('/:id/allergies', patientController.getPatientAllergies);

// Get patient immunizations
router.get('/:id/immunizations', patientController.getPatientImmunizations);

// Get comprehensive patient summary
router.get('/:id/summary', patientController.getPatientSummary);

module.exports = router;
