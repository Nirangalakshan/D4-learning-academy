import Link from "next/link";
import { notFound } from "next/navigation";
const pages: Record<
  string,
  { label: string; title: string; text: string; items: string[] }
> = {
  chess: {
    label: "D4 CHESS ACADEMY",
    title: "Make your next move.",
    text: "A space to explore chess, develop your thinking, and enjoy the challenge of the game.",
    items: [
      "Enquire about beginner and developing-player placement.",
      "Discuss lesson formats, practice, and tournament preparation.",
      "Confirm available class times and equipment with the academy.",
    ],
  },
  education: {
    label: "D4 EDUCATION CENTER",
    title: "Make room for discovery.",
    text: "Explore academic support that helps learners ask questions, deepen understanding, and grow in confidence.",
    items: [
      "Enquire about available subjects and grades.",
      "Discuss learning needs and assessment support.",
      "Confirm teachers, timetable, and fees before enrolment.",
    ],
  },
  about: {
    label: "MEET D4",
    title: "Thinking beyond the ordinary.",
    text: "D4 brings Chess Academy and Education Center together under one brand, connecting strategic thinking and academic learning.",
    items: [
      "Two divisions, with separate learning records for each enrolment.",
      "Manual admission review to discuss a suitable placement.",
      "A private portal for students and verified guardians.",
    ],
  },
  classes: {
    label: "FIND YOUR CLASS",
    title: "A place for your next step.",
    text: "Explore both divisions and enquire about a suitable class. Confirmed timetables, fees, teachers, and availability will be published after academy approval.",
    items: [
      "Chess Academy: ask about levels and coaching options.",
      "Education Center: ask about subjects and grades.",
      "Share your preferred time in an admission enquiry.",
    ],
  },
  contact: {
    label: "LET’S TALK",
    title: "Start a conversation.",
    text: "Use the admission enquiry form to share your interest with D4. Contact details, location, and opening hours are awaiting confirmation from the academy.",
    items: [
      "Choose Chess Academy or Education Center.",
      "Provide a guardian contact number and preferred class.",
      "The academy reviews each enquiry before confirming admission.",
    ],
  },
  privacy: {
    label: "DRAFT PRIVACY NOTICE",
    title: "Your information matters.",
    text: "This notice requires academy approval before live collection. Academy contact details, hosting location, lawful basis, retention periods, and rights procedures are still to be confirmed.",
    items: [
      "Admission information is used to review enquiries and contact guardians.",
      "Student profiles, photographs, and learning records are private and restricted to authorized linked accounts.",
      "Public photo permission must be requested separately from admission consent.",
      "Avoid health, identity-document, or other sensitive details in enquiry notes.",
    ],
  },
};
export function generateStaticParams() {
  return Object.keys(pages).map((page) => ({ page }));
}
export default async function Content({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  const item = pages[page];
  if (!item) notFound();
  return (
    <section className="inner">
      <p className="eyebrow">{item.label}</p>
      <h1>{item.title}</h1>
      <p className="lead">{item.text}</p>
      <div className="details">
        {item.items.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
      <div className="actions">
        <Link
          className="button"
          href={
            page === "chess" || page === "education"
              ? `/join?division=${page}`
              : "/join"
          }
        >
          Enquire about admission
        </Link>
        <Link className="text-link" href="/login">
          Student profile login
        </Link>
      </div>
    </section>
  );
}
