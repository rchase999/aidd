const STANCE_LABEL = {
  apply: 'APPLY',
  infer: 'INFER',
  innovate: 'INNOVATE'
};

const STANCE_RULE = {
  apply: 'Binding. Build exactly this. No substitution without asking the user.',
  infer: 'Reference only. Read it, take the idea, then decide independently. Do not copy the choice wholesale.',
  innovate: 'Departure point. Invent something genuinely different for this segment; this option marks the ground already covered.',
  locked: 'Settled by the existing codebase. Build with it, not around it. If it genuinely blocks the work, raise it — do not quietly replace it.'
};

function bullets(items, prefix = '  - ') {
  if (!items || items.length === 0) return '';
  return items.map((i) => `${prefix}${String(i).trim()}`).join('\n') + '\n';
}

function sourceList(sources) {
  if (!sources || sources.length === 0) return '';
  return sources.map((s) => `  - [${s.title}](${s.url})`).join('\n') + '\n';
}

/**
 * Render the binding decision contract that the execution phase consumes.
 * Deterministic: same submission always produces the same markdown.
 */
export function renderDecisions(doc) {
  const L = [];
  const c = doc.counts;

  L.push(`# Research Gate Decisions — ${doc.project}`);
  L.push('');
  L.push(`- Gate: \`${doc.gate}\``);
  L.push(`- Mode: \`${doc.mode || 'greenfield'}\``);
  L.push(`- Submitted: ${doc.submittedAt}`);
  L.push(
    `- Segments: ${c.segments} — ${c.locked || 0} locked by the codebase, ${c.open ?? c.segments} open ` +
      `(resolved ${c.resolved}, deferred to Claude ${c.deferred})`
  );
  L.push(`- Stances: ${c.apply} apply / ${c.infer} infer / ${c.innovate} innovate`);
  L.push('');

  if (doc.context) {
    const ctx = doc.context;
    L.push('## What the existing codebase already fixes');
    L.push('');
    if (ctx.summary) {
      L.push(ctx.summary);
      L.push('');
    }
    if (ctx.stack?.length) {
      L.push('| In place | Evidence |');
      L.push('| --- | --- |');
      ctx.stack.forEach((s) => L.push(`| ${s.name}${s.detail ? ` — ${s.detail}` : ''} | \`${s.evidence}\` |`));
      L.push('');
    }
    if (ctx.constraints?.length) {
      L.push('Constraints carried in from the existing code:');
      L.push('');
      L.push(bullets(ctx.constraints, '- ').trimEnd());
      L.push('');
    }
    if (ctx.doNotBreak?.length) {
      L.push('**Must not break:**');
      L.push('');
      L.push(bullets(ctx.doNotBreak, '- ').trimEnd());
      L.push('');
    }
  }
  L.push('## How to read this file');
  L.push('');
  L.push('| Stance | Meaning |');
  L.push('| --- | --- |');
  L.push(`| \`APPLY\` | ${STANCE_RULE.apply} |`);
  L.push(`| \`INFER\` | ${STANCE_RULE.infer} |`);
  L.push(`| \`INNOVATE\` | ${STANCE_RULE.innovate} |`);
  L.push('| `DEFERRED` | The user made no call. Claude decides, states the decision in the charter, and flags it for review. |');
  L.push('| `LOCKED` | Already settled by the existing codebase. Not a choice — a fact to build with. Changing it needs its own conversation. |');
  L.push('');
  L.push('A segment may carry several stances at once (e.g. one `APPLY` plus two `INFER`s).');
  L.push('At most one `APPLY` per segment — that is the load-bearing choice.');
  L.push('');
  L.push('## Directive summary');
  L.push('');
  L.push('| # | Segment | Stance | Option |');
  L.push('| --- | --- | --- | --- |');

  let row = 0;
  doc.segments.forEach((seg) => {
    if (seg.locked) {
      row += 1;
      L.push(`| ${row} | ${seg.title} | \`LOCKED\` | ${seg.lockedAs || '—'} |`);
      return;
    }
    if (seg.defer) {
      row += 1;
      L.push(`| ${row} | ${seg.title} | \`DEFERRED\` | — |`);
      return;
    }
    seg.choices.forEach((ch) => {
      row += 1;
      L.push(`| ${row} | ${seg.title} | \`${STANCE_LABEL[ch.stance]}\` | ${ch.optionName} |`);
    });
  });

  L.push('');
  L.push('---');
  L.push('');

  doc.segments.forEach((seg, i) => {
    L.push(`## ${i + 1}. ${seg.title}`);
    L.push('');
    if (seg.summary) {
      L.push(`_${seg.summary}_`);
      L.push('');
    }

    if (seg.locked) {
      L.push(`**LOCKED → ${seg.lockedAs || 'already in place'}**`);
      L.push('');
      L.push(`> ${STANCE_RULE.locked}`);
      L.push('');
      if (seg.lockedReason) {
        L.push(`- Why it is fixed: ${seg.lockedReason}`);
        L.push('');
      }
    } else if (seg.defer) {
      L.push('**DEFERRED — Claude decides.**');
      L.push('');
      L.push('> The user left this open. Pick the option the research best supports, record the pick and the reason in the charter, and mark it `[claude-call]` so it is easy to revisit.');
      L.push('');
    } else {
      const order = { apply: 0, infer: 1, innovate: 2 };
      [...seg.choices]
        .sort((a, b) => order[a.stance] - order[b.stance])
        .forEach((ch) => {
          L.push(`**${STANCE_LABEL[ch.stance]} → ${ch.optionName}**`);
          L.push('');
          L.push(`> ${STANCE_RULE[ch.stance]}`);
          L.push('');
          if (ch.pros.length) {
            L.push('- Strengths on record:');
            L.push(bullets(ch.pros, '    - ').trimEnd());
          }
          if (ch.cons.length) {
            L.push('- Known costs — carry these into the build, do not rediscover them:');
            L.push(bullets(ch.cons, '    - ').trimEnd());
          }
          if (ch.sources.length) {
            L.push('- Sources:');
            L.push(sourceList(ch.sources).trimEnd());
          }
          L.push('');
        });
    }

    if (seg.note) {
      L.push('**User note on this segment:**');
      L.push('');
      L.push(seg.note.split('\n').map((l) => `> ${l}`).join('\n'));
      L.push('');
    }
  });

  L.push('---');
  L.push('');
  L.push('## Global notes from the user');
  L.push('');
  L.push(doc.globalNote ? doc.globalNote.split('\n').map((l) => `> ${l}`).join('\n') : '_(none)_');
  L.push('');
  L.push('## Machine-readable block');
  L.push('');
  L.push('```json');
  L.push(JSON.stringify(doc, null, 2));
  L.push('```');
  L.push('');

  return L.join('\n');
}
