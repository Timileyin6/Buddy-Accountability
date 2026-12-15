"use client";

import { useState, type FormEvent } from "react";
import { ChatBubble, Chip, IconButton, SendIcon, TextField } from "@/components/ui";
import { useActions, useChat, useLastKept } from "@/lib/data/store";

/**
 * The planning assistant conversation: messages with Keep / Undo under each proposal,
 * suggestion chips and the message box. The AI itself arrives in Phase 12; for now
 * messages you send are added to the conversation.
 */
export function ChatMessages({ surface }: { surface: "phone" | "desktop" }) {
  const chat = useChat();
  const { keepProposal, undoProposal } = useActions();
  return (
    <>
      {chat.map((m) =>
        m.from === "user" ? (
          <ChatBubble key={m.id} from="user" surface={surface}>
            {m.text}
          </ChatBubble>
        ) : (
          <ChatBubble
            key={m.id}
            from="assistant"
            surface={surface}
            proposal={
              m.proposal && {
                items: m.proposal.items,
                decided: m.proposal.status !== "pending",
                onKeep: () => keepProposal(m.id),
                onUndo: () => undoProposal(m.id),
              }
            }
          >
            {m.text}
          </ChatBubble>
        ),
      )}
    </>
  );
}

/** Desktop shows only "Plan my week" and "Find free time" (DesktopHome); `autoFocus` puts the cursor in the box. */
export function ChatComposer({ surface, autoFocus }: { surface: "phone" | "desktop"; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const { sendMessage, undoProposal } = useActions();
  const lastKept = useLastKept();
  const desktop = surface === "desktop";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    sendMessage(text.trim());
    setText("");
  }

  return (
    <>
      <div className={desktop ? "flex flex-wrap gap-2" : "flex gap-2 overflow-x-auto"}>
        <Chip size={surface} onClick={() => sendMessage("Plan my week")}>
          Plan my week
        </Chip>
        <Chip size={surface} onClick={() => sendMessage("Find free time")}>
          Find free time
        </Chip>
        {!desktop && (
          <Chip size={surface} onClick={() => lastKept && undoProposal(lastKept)}>
            Undo changes
          </Chip>
        )}
      </div>
      <form onSubmit={submit} className={desktop ? "flex items-center gap-2" : "flex items-center gap-2.5"}>
        <TextField
          variant="pill"
          size={desktop ? 46 : 48}
          label="Message"
          placeholder={desktop ? "Ask about your week" : "Ask anything about your week"}
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <IconButton type="submit" label="Send" size={desktop ? 46 : 48} tone="primary">
          <SendIcon size={desktop ? 18 : 20} />
        </IconButton>
      </form>
    </>
  );
}
