import {
  requestTime,
  rows,
  batch,
  date,
  type Row,
  type Route,
} from "@/server/community";
import { member } from "@/server/session";
import { signed } from "@/server/media";
import {
  Shell,
  Box,
  Button,
  Text,
  Empty,
  Pager,
  Safety,
  Report,
} from "@/ui/community/Shell";
import { Select } from "@/ui/Forms";
import { categories } from "@/domain/community";
import { Command } from "@/ui/CommunityForm";
import Image from "next/image";
import Link from "next/link";
function Editing({ post, comment = false }: { post: Row; comment?: boolean }) {
  return post.mine ? (
    <details className="quiet">
      <summary>Edit or delete</summary>
      <Command
        op={comment ? "edit_comment" : "edit_post"}
        label="Save changes"
        values={{ id: post.id }}
      >
        <Text
          label="Text"
          name="body"
          initial={post.body}
          max={comment ? 1000 : 3000}
        />
      </Command>
      <Button
        op={comment ? "delete_comment" : "delete_post"}
        id={post.id}
        label={comment ? "Delete comment" : "Delete post"}
      />
    </details>
  ) : (
    <>
      <Report kind={comment ? "comment" : "post"} id={post.id} />
      <Safety handle={post.handle} />
    </>
  );
}
async function Post({
  p,
  detail,
  space,
}: {
  p: Row;
  detail: boolean;
  space?: string;
}) {
  const img = await signed(p.photo, true);
  return (
    <Box>
      <div className="row between">
        <h2>@{p.handle}</h2>
        <span className="chip">{p.category}</span>
      </div>
      <small>
        {date(p.created_at)} ·{" "}
        {space ? "Space members only" : "All platform members"}
      </small>
      <p className="story">{p.body}</p>
      {img && (
        <Image
          unoptimized
          className="photo"
          width={800}
          height={600}
          src={img}
          alt={"Image shared by @" + p.handle}
        />
      )}
      <div className="row">
        <Button
          op="react"
          id={p.id}
          label={(p.reacted ? "♥ Liked" : "♡ Like") + " · " + p.count}
        />
        {!detail && (
          <Link href={"/feed?id=" + p.id + (space ? "&space=" + space : "")}>
            Comments · {p.comments}
          </Link>
        )}
      </div>
      <Editing post={p} />
    </Box>
  );
}
export default async function Feed({ searchParams }: Route) {
  const { client } = await member();
  const q = await searchParams;
  const [list, spaces] = await Promise.all([
    rows("feed", { id: q.id, space: q.space, page: q.id ? "1" : q.page }),
    q.space ? rows("spaces", { id: q.space }) : Promise.resolve([]),
  ]);
  const space = spaces[0];
  if (
    q.space &&
    (!space ||
      space.membership !== "joined" ||
      space.status !== "active" ||
      (space.expires && Date.parse(space.expires) < requestTime()))
  )
    return (
      <Shell section="feed" title="Discussion unavailable">
        <Link href="/groups">Browse groups</Link>
      </Shell>
    );
  const p = list[0];
  const comments =
    q.id && p ? await rows("comments", { id: q.id, page: q.page }) : [];
  const { data: profile } = await client.rpc("my_profile");
  return (
    <Shell
      section="feed"
      title={space?.name || "Community feed"}
      subtitle={
        space
          ? "Only members of this space can participate. Authorized safety moderators may review reported content when needed for safety investigations."
          : "What are you learning, building or curious about?"
      }
    >
      <Link
        href={
          q.id
            ? space
              ? "/feed?space=" + space.id
              : "/feed"
            : space
              ? "/groups?id=" + space.id
              : "/groups?mine=joined"
        }
      >
        {q.id
          ? "← Back to discussion"
          : space
            ? "← About this space"
            : "Open a group or Circle to post privately →"}
      </Link>
      {!q.id && (
        <Box>
          <Command
            op="post"
            label="Publish post"
            values={space ? { space: space.id } : {}}
          >
            <Text name="body" label="Share with the community" max={3000} />
            <div className="pair">
              <Select
                name="category"
                label="Post category"
                options={categories}
                initial="General"
              />
              <label>
                Image (optional, up to 2 MB)
                <input
                  type="file"
                  name="image"
                  accept="image/jpeg,image/png,image/webp"
                />
              </label>
            </div>
            <small>
              Posting as @{profile?.username} to{" "}
              {space ? space.name + " members only" : "all platform members"}.
              Your handle is visible even with a private profile. Keep contact
              details private.
            </small>
          </Command>
        </Box>
      )}
      {!list.length && (
        <Empty>
          {q.id ? "Post unavailable." : "No posts yet. Start the conversation."}
        </Empty>
      )}
      {list.slice(0, batch).map((post) => (
        <Post key={post.id} p={post} detail={!!q.id} space={q.space} />
      ))}
      {q.id && p && (
        <Box title="Comments">
          <Command op="comment" values={{ id: p.id }} label="Add comment">
            <Text name="body" label="Your reply" />
          </Command>
          {comments.slice(0, batch).map((c) => (
            <div className="entry stack" key={c.id}>
              <strong>@{c.handle}</strong>
              <p className="story">{c.body}</p>
              {c.helpful ? (
                <span className="chip">Helpful</span>
              ) : (
                p.mine &&
                !c.mine && (
                  <Button op="helpful" id={c.id} label="Mark helpful" />
                )
              )}
              <Editing post={c} comment />
            </div>
          ))}
        </Box>
      )}
      <Pager q={q} list={q.id ? comments : list} />
    </Shell>
  );
}
