import { notFound } from "next/navigation";
import Book from "../book";
export default async function Page({
  params,
}: {
  params: Promise<{ gym: string }>;
}) {
  const { gym } = await params;
  if (gym !== "forge" && gym !== "peak") notFound();
  return <Book key={gym} gym={gym} />;
}
