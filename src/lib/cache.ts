import { revalidatePath } from "next/cache";

export function revalidatePublicPages() {
  try {
    revalidatePath("/");
    revalidatePath("/about");
    revalidatePath("/courses");
    revalidatePath("/internships");
    revalidatePath("/workshops");
    revalidatePath("/college-workshop");
    revalidatePath("/mentors");
  } catch {
    // Ignore outside Next.js request context (e.g. unit tests)
  }
}
