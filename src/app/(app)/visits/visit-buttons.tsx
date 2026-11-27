"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markVisitDoneAction } from "@/app/actions/leads";

export function VisitButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (came: boolean) =>
    start(async () => {
      await markVisitDoneAction(id, came);
      router.refresh();
    });
  return (
    <div className="flex gap-2">
      <button className="btn bg-emerald-600 px-3 py-1.5 text-xs text-white hover:bg-emerald-700" disabled={pending} onClick={() => run(true)}>
        Visited
      </button>
      <button className="btn-secondary px-3 py-1.5 text-xs" disabled={pending} onClick={() => run(false)}>
        Didn&apos;t come
      </button>
    </div>
  );
}
