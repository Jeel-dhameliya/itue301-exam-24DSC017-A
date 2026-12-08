export const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

export const VISIT_TYPES = [
  { value: 'in-person', label: 'In-Person Consultation' },
  { value: 'video', label: 'Video Consultation (20% Off)' },
];

// Mock doctor catalog used until backend API is connected in later tasks
export const MOCK_DOCTORS = [
  {
    id: 'doc-1',
    name: 'Dr. Ananya Sharma',
    specialty: 'General Physician',
    consultationFee: 500,
  },
  {
    id: 'doc-2',
    name: 'Dr. Rohan Mehta',
    specialty: 'Cardiologist',
    consultationFee: 800,
  },
  {
    id: 'doc-3',
    name: 'Dr. Priya Nair',
    specialty: 'Dermatologist',
    consultationFee: 650,
  },
  {
    id: 'doc-4',
    name: 'Dr. Vikram Patel',
    specialty: 'Orthopedic Surgeon',
    consultationFee: 749,
  },
];
