/**
 * What a session can be sent from the client: the key combos `claudex desktop keys` presses,
 * grouped the way the Send Keys modal shows them, and the preset prompts both session menus list. Its
 * own module because those are client components and `desktop.ts` reaches for child_process.
 */
export const COMMON_COMMANDS = ['proceed', '/commit', '/exit'] as const;

export type CommonCommand = (typeof COMMON_COMMANDS)[number];

export function isCommonCommand(value: unknown): value is CommonCommand {
  return COMMON_COMMANDS.some((command) => command === value);
}

/** A button that presses its keys the moment it is tapped, one after the other. */
export type KeyButton = { label: string; keys: readonly string[] };

export const COMMAND_KEYS: readonly KeyButton[] = [
  { label: 'Enter', keys: ['enter'] },
  { label: 'Esc', keys: ['esc'] },
  { label: 'Double Esc', keys: ['esc', 'esc'] },
  { label: 'Tab', keys: ['tab'] },
  { label: 'Shift+Tab', keys: ['shift+tab'] },
  { label: 'Ctrl+C', keys: ['ctrl+c'] },
  { label: 'Ctrl+D', keys: ['ctrl+d'] },
  { label: 'Ctrl+L', keys: ['ctrl+l'] },
  { label: 'Ctrl+U', keys: ['ctrl+u'] },
];

/**
 * The navigation block as on a keyboard: Home and End above the arrows, Page Up and Page Down
 * either side of Up.
 */
export const NAVIGATION_KEY_ROWS: readonly (readonly KeyButton[])[] = [
  [
    { label: 'Home', keys: ['home'] },
    { label: 'End', keys: ['end'] },
  ],
  [
    { label: 'PgUp', keys: ['page_up'] },
    { label: '↑', keys: ['up'] },
    { label: 'PgDn', keys: ['page_down'] },
  ],
  [
    { label: '←', keys: ['left'] },
    { label: '↓', keys: ['down'] },
    { label: '→', keys: ['right'] },
  ],
];

/** In the order a combo is written: Ctrl+Alt+Shift+P. */
export const MODIFIERS = [
  { modifier: 'ctrl', label: 'Ctrl' },
  { modifier: 'alt', label: 'Alt' },
  { modifier: 'shift', label: 'Shift' },
] as const;

export type Modifier = (typeof MODIFIERS)[number]['modifier'];

/** The keys a combo can end in that no character stands for, in the rows the modal shows. */
export const NAMED_KEY_ROWS = [
  [
    { key: 'enter', label: 'Enter' },
    { key: 'esc', label: 'Esc' },
    { key: 'tab', label: 'Tab' },
  ],
  [
    { key: 'space', label: 'Space' },
    { key: 'backspace', label: '⌫' },
    { key: 'delete', label: 'Del' },
  ],
  [
    { key: 'home', label: 'Home' },
    { key: 'end', label: 'End' },
    { key: 'page_up', label: 'PgUp' },
    { key: 'page_down', label: 'PgDn' },
  ],
  [
    { key: 'left', label: '←' },
    { key: 'up', label: '↑' },
    { key: 'down', label: '↓' },
    { key: 'right', label: '→' },
  ],
] as const;

type NamedKey = (typeof NAMED_KEY_ROWS)[number][number]['key'];

/** What a combo can end in: a named key, or the one character typed for it. */
export type ComboKey =
  | { kind: 'named'; key: NamedKey; label: string }
  | { kind: 'character'; key: string };

export type Combo = { modifiers: readonly Modifier[]; key: ComboKey };

const heldModifiers = (combo: Combo) =>
  MODIFIERS.filter(({ modifier }) => combo.modifiers.includes(modifier));

/** The combo as `claudex desktop keys` spells it, `ctrl+alt+p`. */
export function comboKeys(combo: Combo): string {
  return [
    ...heldModifiers(combo).map(({ modifier }) => modifier),
    combo.key.key,
  ].join('+');
}

/** The combo as a person reads it, `Ctrl+Alt+P`. */
export function comboLabel(combo: Combo): string {
  const held = heldModifiers(combo).map(({ label }) => label);
  const key = combo.key;
  if (key.kind === 'named') return [...held, key.label].join('+');
  else if (key.kind === 'character')
    return [...held, held.length ? key.key.toUpperCase() : key.key].join('+');
  else throw new Error(`Unexpected key: ${key satisfies never}`);
}
