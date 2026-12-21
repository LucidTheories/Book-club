// How to use Bookworm Buddies: 5 simple steps with numbered pictures.
// Open to everyone (no sign-in needed), so it can be shared as a link.
import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BackLink, Card, LinkButton } from "@/components/ui";
import signIn from "./images/1-login.webp";
import home from "./images/2-home.webp";
import club from "./images/3-club.webp";
import buddy from "./images/4-buddy.webp";
import room from "./images/5-room.webp";

export const metadata: Metadata = {
  title: "How to use Bookworm Buddies",
  description: "Read a book together with friends, one cozy chapter at a time. Here's how it works in 5 steps.",
};

type Step = { title: string; intro: string; items: ReactNode[]; tip?: string; picture: StaticImageData; alt: string };

const STEPS: Step[] = [
  {
    title: "Sign in",
    intro: "No password needed.",
    items: [
      "Type your email.",
      <>
        Tap <b>Email me a sign-in link</b>. Open the email and tap the link. You&apos;re in.
      </>,
      <>
        In a hurry? Type a name and tap <b>Continue as a guest</b>. No email needed.
      </>,
    ],
    picture: signIn,
    alt: "The sign-in page, numbered 1 to 3",
  },
  {
    title: "Start or join a club",
    intro: "My clubs is home. It shows every club you're in and what to read next.",
    items: [
      <>
        <b>Your buddy:</b> tap to visit your reading buddy (step 4).
      </>,
      <>
        <b>Your club:</b> tap to open its schedule (step 3).
      </>,
      <>
        <b>Create a club:</b> search for your book, then pick your meeting day and how many weeks. The reading is split
        up for you.
      </>,
      <>
        <b>Got a code?</b> Type the code a friend sent you and tap <b>Join</b>.
      </>,
    ],
    picture: home,
    alt: "My clubs, numbered 1 to 4",
  },
  {
    title: "Read along with your club",
    intro: "Each meeting card shows the date and what to read.",
    items: [
      <>
        <b>Invite friends:</b> send them the link to join.
      </>,
      <>
        <b>Copy schedule:</b> copies the whole plan to paste in a group chat.
      </>,
      <>
        <b>Who&apos;s caught up:</b> see who has finished their reading.
      </>,
      <>
        <b>I read it:</b> tap when you&apos;ve finished that part.
      </>,
      <>
        <b>Discuss:</b> chat about that part of the book.
      </>,
      <>
        <b>Mark meeting done:</b> the host taps this after you meet.
      </>,
    ],
    picture: club,
    alt: "A club page, numbered 1 to 6",
  },
  {
    title: "Raise your reading buddy",
    intro: "The first time, pick one of 5 buddies and give it a name.",
    items: [
      <>
        <b>Level bar:</b> how many more books until the next level.
      </>,
      <>
        <b>Feed a book:</b> find a book you finished, add stars or a review, and feed it. Club books you finish are added
        for you.
      </>,
      <>
        <b>Pick a reward:</b> when your buddy levels up, choose 1 of 3 things, like a hat, a scarf or a little pal.
      </>,
      <>
        <b>Wardrobe:</b> tap any item to put it on or take it off. Everyone starts with reading glasses and rosy cheeks.
      </>,
    ],
    tip: "Tip: tap a clubmate's buddy on a club page to visit their room and books.",
    picture: buddy,
    alt: "Your buddy's page, numbered 1 to 4",
  },
  {
    title: "Play in your buddy's room",
    intro: "The room changes with the time of day: sunny days, a glowing sunset, and a cozy night with a lamp and fireflies.",
    items: [
      <>
        <b>Window:</b> tap to add your ZIP code and see your real weather outside.
      </>,
      <>
        <b>Calendar:</b> shows your next club meeting. Tap it to go to that club.
      </>,
      <>
        <b>Bookcase:</b> tap to see every book you&apos;ve read, with your reviews and private notes.
      </>,
      <>
        <b>Pet bed:</b> sometimes your buddy is napping here. Tap it to wake it up.
      </>,
    ],
    picture: room,
    alt: "The room at night, numbered 1 to 4",
  },
];

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <BackLink href="/">Bookworm Buddies</BackLink>
      <header>
        <h1 className="text-3xl font-semibold">How to use Bookworm Buddies</h1>
        <p className="mt-1 text-ink-soft">
          Read a book together with friends, one cozy chapter at a time. Here&apos;s how it works in 5 steps.
        </p>
      </header>

      <ol className="space-y-6">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-xl font-semibold">
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plum text-base text-white">
                  {i + 1}
                </span>
                {step.title}
              </h2>
              <p className="text-ink-soft">{step.intro}</p>
              <ol className="space-y-2">
                {step.items.map((item, n) => (
                  <li key={n} className="flex gap-2">
                    <span
                      aria-hidden
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF4F7B] text-xs font-bold text-white"
                    >
                      {n + 1}
                    </span>
                    <span>
                      <span className="sr-only">{n + 1}. </span>
                      {item}
                    </span>
                  </li>
                ))}
              </ol>
              {step.tip && <p className="text-sm text-ink-soft">{step.tip}</p>}
              <Image
                src={step.picture}
                alt={step.alt}
                sizes="(max-width: 480px) 100vw, 440px"
                className="mx-auto h-auto w-full max-w-sm rounded-2xl border border-lavender"
              />
            </Card>
          </li>
        ))}
      </ol>

      <Card className="bg-lavender-soft text-center">
        <p className="font-bold">Ready to read together?</p>
        <LinkButton href="/" className="mt-3">
          Open Bookworm Buddies
        </LinkButton>
        <p className="mt-3 text-sm text-ink-soft">
          Got an invite link from a friend? Just tap it. You&apos;ll join their club right after you sign in.
        </p>
      </Card>
      <p className="text-center text-xs text-ink-soft">
        <Link href="/help" className="underline">
          {"book-club-liard-three.vercel.app/help"}
        </Link>
      </p>
    </div>
  );
}
