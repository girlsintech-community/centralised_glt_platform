import { avatars, type Profile } from "@/domain/member";
import { signed } from "@/server/media";
import Image from "next/image";
type CardData = Pick<
  Profile,
  "display_name" | "username" | "avatar" | "bio" | "interests" | "photo"
> & { location?: string; organization?: string };
export async function Card({ data }: { data: CardData }) {
  const src = await signed(data.photo);
  return (
    <article className="stack text-center">
      {src ? (
        <Image
          src={src}
          unoptimized
          width={100}
          height={100}
          alt=""
          className="mx-auto rounded-full"
        />
      ) : (
        <div className="text-6xl">{avatars[data.avatar]}</div>
      )}
      <h2>{data.display_name}</h2>
      <p>@{data.username}</p>
      <p>{data.bio}</p>
      {(data.location || data.organization) && (
        <p>{[data.location, data.organization].filter(Boolean).join(" · ")}</p>
      )}
      <div className="chips justify-center">
        {data.interests.map((i) => (
          <span className="chip" key={i}>
            {i}
          </span>
        ))}
      </div>
    </article>
  );
}
