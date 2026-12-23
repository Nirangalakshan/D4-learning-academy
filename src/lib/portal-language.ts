"use client";
import { useEffect, useSyncExternalStore } from "react";
const sinhala: Record<string, string> = {
  "Student portal": "ශිෂ්‍ය ද්වාරය",
  "Student & parent login": "සිසු සහ දෙමාපිය පිවිසුම",
  "Welcome back.": "නැවත සාදරයෙන් පිළිගනිමු.",
  Email: "ඊමේල් ලිපිනය",
  Password: "මුරපදය",
  Show: "පෙන්වන්න",
  Hide: "සඟවන්න",
  "Sign in": "පිවිසෙන්න",
  "Signing in…": "පිවිසෙමින්…",
  "Forgot password?": "මුරපදය අමතකද?",
  "Reset password": "මුරපදය යළි සකසන්න",
  "Send reset instructions": "උපදෙස් යවන්න",
  "Back to sign in": "පිවිසුම වෙත",
  "Back to website": "වෙබ් අඩවිය වෙත",
  "Enquire about admission": "ඇතුළත් වීම ගැන විමසන්න",
  "Your learning journey": "ඔබේ ඉගෙනුම් ගමන",
  Overview: "සාරාංශය",
  Attendance: "පැමිණීම",
  Assessments: "ඇගයීම්",
  Growth: "ප්‍රගතිය",
  Resources: "ඉගෙනුම් සම්පත්",
  Reports: "වාර්තා",
  Tournaments: "තරගාවලි",
  Account: "ගිණුම",
  "Log out": "ඉවත් වන්න",
  "Owner workspace": "හිමිකරුගේ පාලන පුවරුව",
  Student: "ශිෂ්‍යයා",
  Division: "අංශය",
  "Chess Academy": "චෙස් ඇකඩමිය",
  "Education Center": "අධ්‍යාපන මධ්‍යස්ථානය",
  "Student ID": "ශිෂ්‍ය අංකය",
  "Grade / level": "ශ්‍රේණිය / මට්ටම",
  "Class group": "පන්ති කණ්ඩායම",
  Enrolled: "ඇතුළත් වූ දිනය",
  "Not assigned": "පවරා නැත",
  "Not yet assessed": "තවම ඇගයීමට ලක් කර නැත",
  "No records yet": "තවම වාර්තා නොමැත",
  "Latest assessment": "නවතම ඇගයීම",
  "Published reports": "ප්‍රකාශිත වාර්තා",
  "Learning milestones": "ඉගෙනුම් සන්ධිස්ථාන",
  "Recent assessments": "මෑත ඇගයීම්",
  "Latest announcement": "නවතම නිවේදනය",
  "Next lesson": "මීළඟ පාඩම",
  "View all": "සියල්ල බලන්න",
  Date: "දිනය",
  "Class / topic": "පන්තිය / මාතෘකාව",
  Status: "තත්ත්වය",
  Month: "මාසය",
  "All dates": "සියලු දින",
  present: "පැමිණ ඇත",
  absent: "නොපැමිණ ඇත",
  late: "ප්‍රමාදයි",
  excused: "අවසර සහිතයි",
  Present: "පැමිණි",
  Absent: "නොපැමිණි",
  Late: "ප්‍රමාද වූ",
  Excused: "අවසර ලැබූ",
  "Eligible sessions": "ගණනය කළ සැසි",
  "Attendance history": "පැමිණීමේ ඉතිහාසය",
  "Subject / skill": "විෂය / කුසලතාව",
  "All subjects / skills": "සියලු විෂයන් / කුසලතා",
  Score: "ලකුණු",
  Percentage: "ප්‍රතිශතය",
  Feedback: "ප්‍රතිපෝෂණය",
  "Assessment history": "ඇගයීම් ඉතිහාසය",
  "Score history": "ලකුණු ඉතිහාසය",
  "Assessment average": "ඇගයීම් සාමාන්‍යය",
  "Milestones & next goals": "සන්ධිස්ථාන සහ ඉදිරි ඉලක්ක",
  "Next goals": "ඉදිරි ඉලක්ක",
  "Teacher feedback": "ගුරු ප්‍රතිපෝෂණය",
  "Timetable & upcoming lessons": "කාලසටහන සහ ඉදිරි පාඩම්",
  Homework: "ගෙදර වැඩ",
  Downloads: "බාගත කිරීම්",
  Due: "නියමිත දිනය",
  Download: "බාගත කරන්න",
  "Downloading…": "බාගත වෙමින්…",
  "Monthly & term reports": "මාසික සහ වාර වාර්තා",
  Certificates: "සහතික",
  "Last updated": "අවසන් යාවත්කාලීනය",
  Category: "කාණ්ඩය",
  Rounds: "වට",
  Placing: "ස්ථානය",
  "Verified rating": "තහවුරු කළ ශ්‍රේණිගත කිරීම",
  "Change password": "මුරපදය වෙනස් කරන්න",
  "Current password": "වත්මන් මුරපදය",
  "New password": "නව මුරපදය",
  "Confirm new password": "නව මුරපදය තහවුරු කරන්න",
  "Update password": "මුරපදය යාවත්කාලීන කරන්න",
  "Updating…": "යාවත්කාලීන වෙමින්…",
  "Read-only access": "කියවීමට පමණක් අවසර ඇත",
  "Request a correction": "නිවැරදි කිරීමක් ඉල්ලන්න",
  Refresh: "නැවුම් කරන්න",
  "Loading your records…": "ඔබේ වාර්තා පූරණය වෙමින්…",
  "No linked student profiles": "සම්බන්ධ කළ ශිෂ්‍ය පැතිකඩ නොමැත",
  "No active enrolments": "සක්‍රිය ලියාපදිංචි නොමැත",
  "Try again": "නැවත උත්සාහ කරන්න",
  "Learning progress": "ඉගෙනුම් ප්‍රගතිය",
  "For this enrolment": "මෙම ලියාපදිංචිය සඳහා",
  General: "සාමාන්‍ය",
  "Private student profile": "පෞද්ගලික ශිෂ්‍ය පැතිකඩ",
  "Nothing published here yet.": "තවම මෙහි කිසිවක් ප්‍රකාශ කර නැත.",
  "Your academy will publish records here when they are ready.":
    "වාර්තා සූදානම් වූ විට ඇකඩමිය මෙහි ප්‍රකාශ කරනු ඇත.",
  "Contact the academy to verify your guardian account and link your child.":
    "ඔබේ ගිණුම තහවුරු කර දරුවා සම්බන්ධ කිරීමට ඇකඩමිය අමතන්න.",
  "Use the account email provided by the academy as your login username.":
    "පිවිසුම් නාමය ලෙස ඇකඩමිය ලබා දුන් ගිණුම් ඊමේල් ලිපිනය භාවිත කරන්න.",
  "Accounts are created by the academy after admission. Parents use their own verified linked accounts.":
    "ඇතුළත් කිරීමෙන් පසු ඇකඩමිය ගිණුම් සාදයි. දෙමාපියන් තමන්ගේ තහවුරු කළ ගිණුම් භාවිත කරයි.",
  "Your records, together.": "ඔබේ වාර්තා එකම තැනක.",
  "A clearer picture of every step forward.": "ඔබේ සෑම ඉදිරි පියවරක්ම පැහැදිලිව.",
  "Attendance, assessments, feedback and resources in one private space.":
    "පැමිණීම, ඇගයීම්, ප්‍රතිපෝෂණ සහ සම්පත් එකම පෞද්ගලික ස්ථානයක.",
  "If an account exists, password reset instructions will be sent to that email.":
    "ගිණුමක් තිබේ නම් එම ඊමේල් ලිපිනයට මුරපද උපදෙස් යවනු ඇත.",
  "Could not sign in. Check your details and try again.":
    "පිවිසීමට නොහැකි විය. විස්තර පරීක්ෂා කර නැවත උත්සාහ කරන්න.",
  "Firebase is not configured yet.": "Firebase තවම සකසා නැත.",
  "Unable to send reset instructions. Please try again later.":
    "උපදෙස් යැවීමට නොහැකි විය. පසුව නැවත උත්සාහ කරන්න.",
  "Passwords do not match.": "මුරපද නොගැළපේ.",
  "Password updated. Please sign in again.": "මුරපදය යාවත්කාලීන විය. නැවත පිවිසෙන්න.",
  "Unable to change password. Check your current password and try again.":
    "මුරපදය වෙනස් කළ නොහැක. වත්මන් මුරපදය පරීක්ෂා කර නැවත උත්සාහ කරන්න.",
  "Use at least 12 characters for your new password.":
    "නව මුරපදයට අවම වශයෙන් අක්ෂර 12ක් භාවිත කරන්න.",
  "Only the academy owner can change student records.":
    "ශිෂ්‍ය වාර්තා වෙනස් කළ හැක්කේ ඇකඩමි හිමිකරුට පමණි.",
  "Excused sessions are excluded. Present and late sessions count as attended.":
    "අවසර ලැබූ සැසි ගණනය නොකෙරේ. පැමිණි සහ ප්‍රමාද වූ සැසි පැමිණීම් ලෙස ගණනය කෙරේ.",
  "Scores are grouped by subject or chess skill; different groups are not combined.":
    "විෂය හෝ චෙස් කුසලතාව අනුව ලකුණු වෙන් කර ඇත; වෙනස් කාණ්ඩ එකට ගණනය නොකෙරේ.",
  "No attendance recorded for this period.": "මෙම කාලයට පැමිණීම් වාර්තා නොමැත.",
  "Account security": "ගිණුම් ආරක්ෂාව",
  "Your email": "ඔබේ ඊමේල් ලිපිනය",
  "Your session has expired. Please sign in again.":
    "ඔබේ සැසිය කල් ඉකුත් වී ඇත. නැවත පිවිසෙන්න.",
  "Unable to load your records. Please try again.":
    "ඔබේ වාර්තා පූරණය කළ නොහැක. නැවත උත්සාහ කරන්න.",
  "Student profile not found.": "ශිෂ්‍ය පැතිකඩ හමු නොවීය.",
  "Enrolment not found.": "ලියාපදිංචිය හමු නොවීය.",
  "File not found.": "ගොනුව හමු නොවීය.",
  "Download failed. Please try again.": "බාගත කිරීම අසාර්ථක විය. නැවත උත්සාහ කරන්න.",
  "Unable to log out. Please try again.": "ඉවත් වීමට නොහැකි විය. නැවත උත්සාහ කරන්න.",
};
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("d4-language", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("d4-language", callback);
  };
}
function snapshot() {
  try {
    return localStorage.getItem("d4-language") === "si" ? "si" : "en";
  } catch {
    return "en";
  }
}
export function useLanguage() {
  const language = useSyncExternalStore(subscribe, snapshot, () => "en");
  useEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = "en";
    };
  }, [language]);
  const setLanguage = (value: string) => {
    try {
      localStorage.setItem("d4-language", value);
    } catch {}
    window.dispatchEvent(new Event("d4-language"));
  };
  return {
    language,
    setLanguage,
    t: (key: string) => (language === "si" ? sinhala[key] || key : key),
  };
}
