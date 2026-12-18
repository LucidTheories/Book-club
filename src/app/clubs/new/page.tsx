import { BackLink, PageTitle } from "@/components/ui";
import { CreateClubForm } from "./create-club-form";

export default function NewClubPage() {
  return (
    <div>
      <BackLink href="/">My clubs</BackLink>
      <PageTitle sub="Pick a book, then we'll plan the reading for you.">Start a club</PageTitle>
      <CreateClubForm />
    </div>
  );
}
