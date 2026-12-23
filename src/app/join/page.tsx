import { Suspense } from "react";
import { AdmissionForm } from "@/components/admission-form";
export default function Join() {
  return (
    <section className="inner">
      <p className="eyebrow">TAKE THE FIRST STEP</p>
      <h1>
        A new chapter
        <br />
        <em>starts here.</em>
      </h1>
      <p className="lead">
        This is an admission enquiry. The academy will contact your guardian
        before confirming enrolment.
      </p>
      <Suspense fallback={<p>Loading application…</p>}>
        <AdmissionForm />
      </Suspense>
    </section>
  );
}
