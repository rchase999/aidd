export const STANCES = ['apply', 'infer', 'innovate'];

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

function isStr(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isArr(v) {
  return Array.isArray(v);
}

/**
 * Validate the research options file that drives the gate UI.
 * Returns { ok, errors: string[], warnings: string[] }.
 */
export function validateOptions(doc) {
  const errors = [];
  const warnings = [];

  if (!doc || typeof doc !== 'object') {
    return { ok: false, errors: ['options.json is not an object'], warnings };
  }
  if (!doc.project || !isStr(doc.project.name)) {
    errors.push('project.name is required');
  }
  if (!isArr(doc.segments) || doc.segments.length === 0) {
    errors.push('segments must be a non-empty array');
    return { ok: false, errors, warnings };
  }

  const segIds = new Set();
  doc.segments.forEach((seg, i) => {
    const at = `segments[${i}]`;
    if (!isStr(seg.id) || !SLUG.test(seg.id)) {
      errors.push(`${at}.id must be a lowercase slug`);
    } else if (segIds.has(seg.id)) {
      errors.push(`${at}.id "${seg.id}" is duplicated`);
    } else {
      segIds.add(seg.id);
    }
    if (!isStr(seg.title)) errors.push(`${at}.title is required`);
    if (!isArr(seg.options) || seg.options.length === 0) {
      errors.push(`${at}.options must be a non-empty array`);
      return;
    }
    if (seg.options.length < 2) {
      warnings.push(`${at} ("${seg.title}") offers only one option — a gate with no alternative is not a choice`);
    }

    const optIds = new Set();
    seg.options.forEach((opt, j) => {
      const oat = `${at}.options[${j}]`;
      if (!isStr(opt.id) || !SLUG.test(opt.id)) {
        errors.push(`${oat}.id must be a lowercase slug`);
      } else if (optIds.has(opt.id)) {
        errors.push(`${oat}.id "${opt.id}" is duplicated inside segment "${seg.id}"`);
      } else {
        optIds.add(opt.id);
      }
      if (!isStr(opt.name)) errors.push(`${oat}.name is required`);
      if (!isArr(opt.pros) || opt.pros.length === 0) errors.push(`${oat}.pros must list at least one pro`);
      if (!isArr(opt.cons) || opt.cons.length === 0) errors.push(`${oat}.cons must list at least one con`);
      if (!isArr(opt.sources) || opt.sources.length === 0) {
        errors.push(`${oat}.sources must cite at least one source`);
      } else {
        opt.sources.forEach((src, k) => {
          if (!isStr(src.title)) errors.push(`${oat}.sources[${k}].title is required`);
          if (!isStr(src.url) || !/^https?:\/\//i.test(src.url)) {
            errors.push(`${oat}.sources[${k}].url must be an http(s) URL`);
          }
        });
      }
    });
  });

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Validate a submission coming from the gate page, cross-checked against options.json.
 * Returns { ok, errors, warnings, normalized }.
 */
export function validateSubmission(payload, optionsDoc) {
  const errors = [];
  const warnings = [];

  if (!payload || typeof payload !== 'object') {
    return { ok: false, errors: ['submission is not an object'], warnings, normalized: null };
  }

  const segById = new Map((optionsDoc?.segments || []).map((s) => [s.id, s]));
  const submitted = isArr(payload.segments) ? payload.segments : [];
  if (submitted.length === 0) errors.push('submission.segments is empty');

  const normalizedSegments = [];

  for (const seg of submitted) {
    const known = segById.get(seg?.id);
    if (!known) {
      errors.push(`unknown segment id "${seg?.id}"`);
      continue;
    }
    const optById = new Map(known.options.map((o) => [o.id, o]));
    const choices = isArr(seg.choices) ? seg.choices : [];
    const seen = new Set();
    let applyCount = 0;
    const normChoices = [];

    for (const c of choices) {
      const opt = optById.get(c?.optionId);
      if (!opt) {
        errors.push(`segment "${known.id}": unknown option id "${c?.optionId}"`);
        continue;
      }
      if (!STANCES.includes(c.stance)) {
        errors.push(`segment "${known.id}" / option "${opt.id}": stance must be one of ${STANCES.join('|')}`);
        continue;
      }
      if (seen.has(opt.id)) {
        errors.push(`segment "${known.id}": option "${opt.id}" appears twice`);
        continue;
      }
      seen.add(opt.id);
      if (c.stance === 'apply') applyCount += 1;
      normChoices.push({
        optionId: opt.id,
        optionName: opt.name,
        stance: c.stance,
        pros: opt.pros || [],
        cons: opt.cons || [],
        sources: opt.sources || []
      });
    }

    if (applyCount > 1) {
      errors.push(`segment "${known.id}": ${applyCount} options marked APPLY — only one binding choice per segment`);
    }

    const deferred = seg.defer === true;
    if (!deferred && normChoices.length === 0) {
      warnings.push(`segment "${known.id}" ("${known.title}") has no stance and was not deferred — treating as deferred`);
    }

    normalizedSegments.push({
      id: known.id,
      title: known.title,
      summary: known.summary || '',
      defer: deferred || normChoices.length === 0,
      note: typeof seg.note === 'string' ? seg.note.trim() : '',
      choices: normChoices
    });
  }

  for (const seg of segById.values()) {
    if (!normalizedSegments.some((s) => s.id === seg.id)) {
      warnings.push(`segment "${seg.id}" ("${seg.title}") was missing from the submission — deferred to Claude`);
      normalizedSegments.push({
        id: seg.id,
        title: seg.title,
        summary: seg.summary || '',
        defer: true,
        note: '',
        choices: []
      });
    }
  }

  const normalized = {
    version: 1,
    gate: 'research',
    project: optionsDoc?.project?.name || payload.project || 'untitled',
    submittedAt: new Date().toISOString(),
    globalNote: typeof payload.globalNote === 'string' ? payload.globalNote.trim() : '',
    segments: normalizedSegments,
    counts: {
      segments: normalizedSegments.length,
      resolved: normalizedSegments.filter((s) => !s.defer).length,
      deferred: normalizedSegments.filter((s) => s.defer).length,
      apply: normalizedSegments.reduce((n, s) => n + s.choices.filter((c) => c.stance === 'apply').length, 0),
      infer: normalizedSegments.reduce((n, s) => n + s.choices.filter((c) => c.stance === 'infer').length, 0),
      innovate: normalizedSegments.reduce((n, s) => n + s.choices.filter((c) => c.stance === 'innovate').length, 0)
    }
  };

  return { ok: errors.length === 0, errors, warnings, normalized };
}
