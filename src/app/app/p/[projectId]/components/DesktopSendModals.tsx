'use client';

import { saveTextHistory } from '@/lib/text-history';

import { useRef, useState } from 'react';
import { addToast, apiFetch } from '@/lib/api';
import {
  COMMAND_KEYS,
  comboKeys,
  comboLabel,
  MODIFIERS,
  NAMED_KEY_ROWS,
  NAVIGATION_KEY_ROWS,
  type ComboKey,
  type KeyButton,
  type Modifier,
} from '@/lib/desktop-keys';
import { Modal } from '@/app/app/Modal';
import { SpeakButton } from '@/app/app/SpeakButton';
import { KebabMenu, KebabMenuItem } from '@/app/app/KebabMenu';
import {
  ImageUploadMenuItem,
  ImageUploads,
  useImageUploads,
  withImagePaths,
} from '@/app/app/ImageUploads';
import { projectApiPath } from '@/lib/project-paths';

export function SendTextModal({
  projectId,
  canonicalId,
  windowId,
  title,
  startSpeaking,
  onClose,
}: {
  projectId: string;
  canonicalId: string;
  windowId: string;
  title: string;
  /** Open already dictating. */
  startSpeaking: boolean;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pressEnter, setPressEnter] = useState(true);
  const uploads = useImageUploads();
  const canSend = Boolean(text || uploads.images.length) && !uploads.pending;

  const send = async () => {
    if (!canSend) return;
    if (text) saveTextHistory({ text, source: 'Send text', projectId });
    onClose();

    const res = await apiFetch(`${projectApiPath(projectId)}/desktop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        windowId,
        action: 'type',
        text: withImagePaths(uploads.images, text),
        pressEnter,
      }),
    });
    if (res.ok) addToast('Sent', 'success');
  };

  return (
    <Modal
      heading="Send text"
      subtitle={title}
      onClose={onClose}
      guardDismiss={Boolean(text || uploads.images.length)}
      menu={
        <KebabMenu label="Send options">
          <ImageUploadMenuItem uploads={uploads} />
        </KebabMenu>
      }
    >
      <div className="px-4 py-3 space-y-2">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Text to type into the session"
          className="w-full text-sm border border-foreground/20 rounded-lg px-3 py-2 bg-background resize-none"
        />
        <ImageUploads uploads={uploads} />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={pressEnter}
            onChange={(e) => setPressEnter(e.target.checked)}
            className="w-4 h-4"
          />
          Press Enter afterwards
        </label>
        <div className="flex items-center justify-between gap-2">
          <SpeakButton
            projectId={canonicalId}
            textareaRef={textareaRef}
            onChange={setText}
            autoStart={startSpeaking}
          />
          <div className="flex gap-2">
            <button
              data-modal-cancel
              onClick={onClose}
              className="px-3 py-1.5 text-sm rounded-lg hover:bg-foreground/10"
            >
              Cancel
            </button>
            <button
              onClick={send}
              disabled={!canSend}
              className="px-3 py-1.5 text-sm rounded-lg bg-foreground text-background hover:opacity-90 disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

type PressKeys = (keys: readonly string[]) => Promise<void>;

const KEY_CLASS =
  'px-2 py-2 text-xs font-mono rounded-lg border border-foreground/15';
const TAP_KEY_CLASS = `${KEY_CLASS} bg-foreground/10 active:bg-foreground/20`;

const toggleKeyClass = (on: boolean) =>
  on ? `${KEY_CLASS} bg-foreground text-background` : TAP_KEY_CLASS;

const CLOSE_CLASS = 'px-3 py-1.5 text-sm rounded-lg hover:bg-foreground/10';

export function SendKeysModal({
  projectId,
  windowId,
  title,
  onClose,
}: {
  projectId: string;
  windowId: string;
  title: string;
  onClose: () => void;
}) {
  const [custom, setCustom] = useState(false);

  // The modal stays open on a key press: answering a dialog is usually Down, Down, Enter.
  // Only failures are worth a toast; apiFetch raises those on its own.
  const pressKeys: PressKeys = async (keys) => {
    await apiFetch(`${projectApiPath(projectId)}/desktop/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ windowId, keys }),
    });
  };

  return (
    <Modal
      heading={custom ? 'Send custom keys' : 'Send keys'}
      subtitle={title}
      onClose={onClose}
      menu={
        <KebabMenu label="Key options">
          <KebabMenuItem onSelect={() => setCustom(!custom)}>
            {custom ? 'Common keys' : 'Custom keys'}
          </KebabMenuItem>
        </KebabMenu>
      }
    >
      {custom ? (
        <CustomKeys pressKeys={pressKeys} onClose={onClose} />
      ) : (
        <CommonKeys pressKeys={pressKeys} onClose={onClose} />
      )}
    </Modal>
  );
}

function CommonKeys({
  pressKeys,
  onClose,
}: {
  pressKeys: PressKeys;
  onClose: () => void;
}) {
  const keyButton = ({ label, keys }: KeyButton) => (
    <button
      key={label}
      onClick={() => pressKeys(keys)}
      className={TAP_KEY_CLASS}
    >
      {label}
    </button>
  );

  return (
    <>
      <div className="px-4 py-3 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {COMMAND_KEYS.map(keyButton)}
        </div>
        <div className="space-y-2">
          {NAVIGATION_KEY_ROWS.map((row, i) => (
            <div
              key={i}
              className={`grid gap-2 ${row.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}
            >
              {row.map(keyButton)}
            </div>
          ))}
        </div>
      </div>
      <div className="px-4 py-3 border-t border-foreground/10 flex justify-end">
        <button onClick={onClose} className={CLOSE_CLASS}>
          Close
        </button>
      </div>
    </>
  );
}

/**
 * A combo is put together first and pressed by Send, which names it in full, so a modifier left
 * on shows before it reaches the session. It stays put afterwards, to be sent again.
 */
function CustomKeys({
  pressKeys,
  onClose,
}: {
  pressKeys: PressKeys;
  onClose: () => void;
}) {
  const [modifiers, setModifiers] = useState<readonly Modifier[]>([]);
  const [key, setKey] = useState<ComboKey | null>(null);
  const character = key?.kind === 'character' ? key.key : '';
  const combo = key && { modifiers, key };

  const toggleModifier = (modifier: Modifier) =>
    setModifiers((held) =>
      held.includes(modifier)
        ? held.filter((other) => other !== modifier)
        : [...held, modifier]
    );

  // The box holds one character, so what was typed is whatever the last one does not account
  // for, wherever the caret was. A capital is Shift and its letter, as on a keyboard.
  const typeCharacter = (value: string) => {
    const typed = [...value.replace(character, '').trim()].at(-1);
    if (!typed) {
      setKey(null);
      return;
    }
    const lower = typed.toLowerCase();
    if (lower !== typed) {
      setModifiers((held) =>
        held.includes('shift') ? held : [...held, 'shift']
      );
    }
    setKey({ kind: 'character', key: lower });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (combo) pressKeys([comboKeys(combo)]);
      }}
    >
      <div className="px-4 py-3 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {MODIFIERS.map(({ modifier, label }) => (
            <button
              key={modifier}
              type="button"
              aria-pressed={modifiers.includes(modifier)}
              onClick={() => toggleModifier(modifier)}
              className={toggleKeyClass(modifiers.includes(modifier))}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          value={character}
          onChange={(e) => typeCharacter(e.target.value)}
          aria-label="Character"
          placeholder="Type a character, or pick a key"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="send"
          className="w-full text-sm text-center font-mono border border-foreground/20 rounded-lg px-3 py-2 bg-background"
        />
        <div className="space-y-2">
          {NAMED_KEY_ROWS.map((row, i) => (
            <div
              key={i}
              className={`grid gap-2 ${row.length === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}
            >
              {row.map((named) => (
                <button
                  key={named.key}
                  type="button"
                  aria-pressed={key?.key === named.key}
                  onClick={() => setKey({ kind: 'named', ...named })}
                  className={toggleKeyClass(key?.key === named.key)}
                >
                  {named.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="px-4 py-3 border-t border-foreground/10 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={CLOSE_CLASS}>
          Close
        </button>
        <button
          type="submit"
          disabled={!combo}
          className="px-3 py-1.5 text-sm rounded-lg bg-foreground text-background hover:opacity-90 disabled:opacity-40"
        >
          {combo ? `Send ${comboLabel(combo)}` : 'Send'}
        </button>
      </div>
    </form>
  );
}
