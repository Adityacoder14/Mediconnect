/**
 * Sample prescription photos shipped in public/samples for the OCR demo.
 * `text` is what the paper says; it is used only as an offline fallback
 * when the OCR model cannot be downloaded (no internet during a demo).
 */
export const OCR_SAMPLES = [
  {
    id: 'printed',
    label: 'Printed clinic prescription',
    url: '/samples/prescription-printed.jpg',
    text: `Dr. Ananya Sharma
MBBS, MD (Internal Medicine)
Name: Rahul Verma Age: 35 Date: 12/09/2026
Diagnosis: Acute pharyngitis
Rx
1. Tab. Azithromycin 500mg 1-0-0 x 3 days after food
2. Tab. Paracetamol 650mg 1-1-1 x 5 days after food
3. Tab. Levocetirizine 5mg 0-0-1 x 5 days
4. Syp. Ambroxol 5ml 1-1-1 x 5 days
Advice: Warm saline gargles, plenty of fluids`,
  },
  {
    id: 'handwritten',
    label: 'Handwritten note',
    url: '/samples/prescription-handwritten.jpg',
    text: `Dr. S. Pawar
Name: Vijay Kumar Date: 03/10/2026
Diagnosis: Acid peptic disease
Rx
Tab Pantoprazole 40mg 1-0-0 x 14 days before food
Tab Domperidone 10mg 1-1-1 x 5 days
Syp Sucralfate 10ml 1-1-1 x 7 days
Adv: Avoid spicy food, small meals`,
  },
]
