import Link from "next/link";
export default function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">ONE ACADEMY. MORE POSSIBILITIES.</p>
          <h1>
            Great moves.
            <br />
            Brighter <em>futures.</em>
          </h1>
          <p className="lead">
            From the chessboard to the classroom, discover a space to build
            confidence, nurture curiosity, and take your next step.
          </p>
          <div className="actions">
            <Link className="button" href="#divisions">
              Find your path
            </Link>
            <Link className="text-link" href="/about">
              Get to know D4
            </Link>
          </div>
          <div className="hero-note">
            <span>STRATEGY</span>
            <span>KNOWLEDGE</span>
            <span>GROWTH</span>
          </div>
        </div>
        <div
          className="chess-art"
          role="img"
          aria-label="Illustration of a gold knight on a chessboard"
        >
          <span className="art-label">
            EVERY GREAT JOURNEY
            <br />
            STARTS WITH A MOVE.
          </span>
          <div className="board" />
          <span className="knight">♞</span>
          <span className="art-caption">THE NEXT MOVE IS YOURS.</span>
        </div>
      </section>
      <section id="divisions">
        <div className="section-heading">
          <div>
            <p className="eyebrow">TWO PATHS. ONE PURPOSE.</p>
            <h2>
              Where will you
              <br />
              <em>begin?</em>
            </h2>
          </div>
          <p>
            Choose your interest. Discover a learning journey built around
            progress, practice, and possibility.
          </p>
        </div>
        <div className="division-grid">
          <article className="division">
            <p className="eyebrow">STRATEGY & SKILL</p>
            <span className="symbol" aria-hidden="true">
              ♞
            </span>
            <h3>Chess Academy</h3>
            <p>
              Learn to see the bigger picture. Explore chess through thoughtful
              practice, game analysis, and a love for the game.
            </p>
            <Link href="/chess" className="button">
              Explore chess
            </Link>
          </article>
          <article className="division education">
            <p className="eyebrow">CURIOSITY & KNOWLEDGE</p>
            <span className="symbol" aria-hidden="true">
              ✦
            </span>
            <h3>Education Center</h3>
            <p>
              Make room for understanding. Discover academic learning with space
              to ask questions and build confidence.
            </p>
            <Link href="/education" className="button cream">
              Explore education
            </Link>
          </article>
        </div>
      </section>
      <section className="approach">
        <p className="eyebrow">THE D4 APPROACH</p>
        <div className="two-column">
          <h2>
            Small steps.
            <br />
            <em>Meaningful growth.</em>
          </h2>
          <div>
            {[
              [
                "Learn with purpose",
                "Build understanding through focused lessons and thoughtful practice.",
              ],
              [
                "See your progress",
                "Private records bring attendance, feedback, and learning milestones together.",
              ],
              [
                "Keep moving forward",
                "Use feedback to guide the next step in your learning journey.",
              ],
            ].map(([title, text]) => (
              <article className="principle" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="cta">
        <p className="eyebrow">YOUR NEXT CHAPTER</p>
        <h2>
          It starts with
          <br />
          <em>a little curiosity.</em>
        </h2>
        <p>
          Tell us what you’re interested in. The academy will contact your
          guardian to discuss the next steps.
        </p>
        <Link className="button" href="/join">
          Enquire about admission
        </Link>
      </section>
    </>
  );
}
