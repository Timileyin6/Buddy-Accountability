"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChatBubble, Chip, IconButton, LoadNote, SendIcon, TextField } from "@/components/ui";
import { FIND_FREE_TIME, MAX_MESSAGE } from "@/lib/data/chat";
import { useActions, useChat, useChatStatus, useChatWaiting, useDeciding, useLastKept } from "@/lib/data/store";

/**
 * The planning assistant conversation: messages with Keep / Undo under each proposal,
 * suggestion chips and the message box. Undo keeps working after Keep.
 */
export function ChatMessages({ surface }: { surface: "phone" | "desktop" }) {
  const chat = useChat();
  const waiting = useChatWaiting();
  const deciding = useDeciding();
  const status = useChatStatus();
  const { keepProposal, undoProposal, retryChat } = useActions();
  const end = useRef<HTMLDivElement>(null);
  // Show the newest message, when the chat opens and when one is added.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat.length, waiting]);
  return (
    <>
      <LoadNote
        status={status}
        loading="Loading your chat…"
        error="Couldn't load your earlier messages."
        onRetry={retryChat}
      />
      {status === "ready" && chat.length === 0 && !waiting && (
        <ChatBubble from="assistant" surface={surface}>
          Tell me what you need to get done and I&apos;ll suggest times for it.
        </ChatBubble>
      )}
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
                status: m.proposal.status,
                busy: deciding !== null,
                onKeep: () => keepProposal(m.id),
                onUndo: () => undoProposal(m.id),
              }
            }
          >
            {m.text}
          </ChatBubble>
        ),
      )}
      {waiting && (
        <div role="status" className="contents">
          <ChatBubble from="assistant" surface={surface}>
            Thinking…
          </ChatBubble>
        </div>
      )}
      <div ref={end} />
    </>
  );
}

/** Desktop shows only "Plan my week" and "Find free time" (DesktopHome); `autoFocus` puts the cursor in the box. */
export function ChatComposer({ surface, autoFocus }: { surface: "phone" | "desktop"; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const { sendMessage, undoProposal } = useActions();
  const lastKept = useLastKept();
  const waiting = useChatWaiting();
  const desktop = surface === "desktop";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || waiting) return;
    sendMessage(text.trim());
    setText("");
  }

  return (
    <>
      <div className={desktop ? "flex flex-wrap gap-2" : "-my-1 flex gap-2 overflow-x-auto py-1"}>
        <Chip size={surface} onClick={() => sendMessage("Plan my week")}>
          Plan my week
        </Chip>
        <Chip size={surface} onClick={() => sendMessage(FIND_FREE_TIME)}>
          {FIND_FREE_TIME}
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
          maxLength={MAX_MESSAGE}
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
