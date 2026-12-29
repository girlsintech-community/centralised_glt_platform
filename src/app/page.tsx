import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowDown,
  ShieldCheck,
  Plus,
  UsersRound,
  BookOpen,
  CodeXml,
} from "lucide-react";
import { Spark, Heart, Stickers } from "@/ui/Pixel";
import { current } from "@/server/session";
import { redirect } from "next/navigation";
const cards = [
  {
    Icon: UsersRound,
    title: "Find your circle",
    text: "Share your interests and let other women in tech know what you’re working on.",
  },
  {
    Icon: BookOpen,
    title: "Learn together",
    text: "Set learning goals and share whether you’re looking for a mentor or ready to guide someone.",
  },
  {
    Icon: CodeXml,
    title: "Build with others",
    text: "Tell the community if you’re open to side projects, hackathons or both.",
  },
];
const faq = [
  [
    "Who can join?",
    "Girls Leading Tech is a women-focused community. We welcome women at every stage, from students writing their first line of code to experienced leaders.",
  ],
  [
    "Is it free to join?",
    "Yes. Girls Leading Tech is a nonprofit community and membership is free.",
  ],
  [
    "Who can see my information?",
    "Your profile starts private. Choose who can see your bio, location and school or organization, and preview what each audience sees. Your email and phone are never public.",
  ],
  [
    "How do I get started?",
    "Create an account, confirm your email and choose a username. Then pick a few interests and goals. You can change your answers at any time.",
  ],
];
export default async function Welcome({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string }>;
}) {
  if (await current()) redirect("/home");
  return (
    <>
      {(await searchParams).requested && (
        <p className="notice" role="status">
          Deletion requested. Your profile is hidden.
        </p>
      )}
      <section className="hero">
        <div className="wrap heroInner">
          <div className="copy">
            <div className="badge">
              <Heart /> A community for women in tech
            </div>
            <h1>
              Find your people.
              <br />
              <span>Build together.</span>
            </h1>
            <p>
              Girls Leading Tech is a space for women in tech to make friends,
              learn new skills, and turn ideas into projects together.
            </p>
            <div className="buttons">
              <Link className="btn" href="/register">
                Join the community <ArrowRight size={20} />
              </Link>
              <a href="#community" className="btn secondary">
                Learn more <ArrowDown size={18} />
              </a>
            </div>
            <div className="trust">
              <ShieldCheck size={18} /> Free to join <i /> Privacy first <i />{" "}
              Community led
            </div>
          </div>
          <div className="art">
            <Image
              priority
              unoptimized
              width={1464}
              height={1072}
              src="/community.webp"
              alt="Three women coding together at a laptop against a pink city sunset"
            />
            <Stickers />
            <Spark className="a" />
            <Spark className="b" />
            <Spark className="c" />
            <Spark className="d" />
          </div>
        </div>
      </section>
      <section id="community" className="wrap community">
        <h2>
          <Spark />
          Inside the community
          <Spark />
        </h2>
        <div className="cards">
          {cards.map(({ title, text, Icon }) => (
            <article key={title}>
              <div className="tile">
                <Icon size={27} strokeWidth={2.2} />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="faq">
        <h2>Frequently asked questions</h2>
        {faq.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={20} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    </>
  );
}
