export interface Course {
  seq: number;
  semester: string;
  college: string;
  department: string;
  grade_level: string;
  course_type: string;
  course_area: string;
  course_code: string;
  course_name: string;
  course_name_en: string | null;
  professor: string;
  affiliation: string;
  classroom: string | null;
  period_text: string | null;
  time_text: string | null;
  period_type: string;
  credits: number;
  hours: number;
  theory: number;
  practice: number;
  capacity: number;
  enrolled: number;
  enrolled_male: number;
  enrolled_female: number;
  retake: number;
  class_category: string;
  class_method: string;
  intensive: string;
  grading: string;
  native_lang: string; // 'Y' | 'N'
}
