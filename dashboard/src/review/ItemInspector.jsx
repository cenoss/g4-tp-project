import { useState } from 'react';
import { Check, CircleCheck, Eye, Link2, MessageSquareWarning, RefreshCw, TriangleAlert, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { likelihoodFor, monitoringFor, priorityFor, verdictFor } from '../lib/model.js';
import { evidenceOf, itemHistory, logGap, revisedFlag, ruleChecks } from '../lib/queue.js';
import { useToast } from '../components/Toast.jsx';
import { Button, EvidenceId, LinkedText, MonitorTag, PriorityChip, Rating, ResponseChip, State, Tag, VerdictBadge } from '../components/ui.jsx';
import { useReview } from './context.js';
import { DecisionPanel, ItemJobs } from './slots.jsx';
import { ItemTitle, Pips, shortTitle, signedText, taipeiTime } from './labels.jsx';

const PROFILE = ['audience_brand', 'content', 'channels', 'technology', 'finances_partners'];
const EV_SHOWN = 5;

/** Field names a revision changed → the inspector blocks that show them. */
const changedBase = (fields) => new Set((fields ?? []).map((f) => f.replace(/_(en|zh)$/, '')));

/** The dock's place when nothing can be decided here: a footnote, not a disabled control. */
export function ReadOnlyFooter({ reasonKey }) {
  const { t } = useI18n();
  return <div className="rm-dock"><p className="rm-dock-line"><Eye size={14} aria-hidden /><span>{t(reasonKey)}</span></p></div>;
}

export const footerKey = (r, isSample) => (isSample ? 'lockSample' : r.mode !== 'local' ? 'roomReadOnlyFooter' : r.conn === 'probing' ? 'lockChecking' : r.roomState === 'A1' ? 'roomReadOnlyA1' : null);

function Field({ label, children, changed, lang }) {
  const { t } = useI18n();
  if (children == null || children === '') return null;
  return (
    <div className={`rm-field${changed ? ' rm-changed' : ''}`} lang={lang}>
      <span className="rm-fl">{changed && <Tag variant="warn" sm>{t('fieldChanged')}</Tag>}{label}</span>
      <span className="rm-fv">{children}</span>
    </div>
  );
}

/** en | zh side by side when the inspector is wide enough (container query), stacked otherwise. */
function Bilingual({ record, fields, changed }) {
  const { t } = useI18n();
  const col = (lang, code) => (
    <div className="rm-bi-col" lang={code}>
      <span className="rm-bi-h">{lang === 'en' ? 'English' : '中文'}</span>
      {fields.map(([base, key]) => (
        <Field key={base} label={t(key)} changed={changed.has(base)}>
          {record[`${base}_${lang}`] ? <LinkedText text={record[`${base}_${lang}`]} /> : <span className="italic text-muted">{t('fieldMissing')}</span>}
        </Field>
      ))}
    </div>
  );
  return <div className="rm-bi">{col('en', 'en')}{col('zh', 'zh-Hant-TW')}</div>;
}

function Claim({ item, changed }) {
  const { t } = useI18n();
  const r = item.record;
  if (item.kind === 'verdict') return <Bilingual record={r} fields={[['reason', 'fieldReason']]} changed={changed} />;
  if (item.kind === 'rec') return <Bilingual record={r} fields={[['action', 'fieldAction'], ['rationale', 'fieldRationale'], ['goal', 'fieldGoal'], ['owner_role', 'fieldOwner']]} changed={changed} />;
  if (item.kind === 'brief') {
    return (
      <>
        {r.headline_en || r.headline_zh ? <Bilingual record={r} fields={[['headline', 'fieldHeadline']]} changed={changed} /> : <p className="italic text-muted">{t('fieldNoHeadline')}</p>}
        <BriefMoves item={item} changed={changed} />
      </>
    );
  }
  // outlet: the five profile blocks, each in both languages with its evidence ids
  const p = r.profile ?? {};
  const col = (lang, code) => (
    <div className="rm-bi-col" lang={code}>
      <span className="rm-bi-h">{lang === 'en' ? 'English' : '中文'}</span>
      {PROFILE.map((k) => p[k] && (
        <Field key={k} label={t(`dim_${k}`)} changed={changed.has('profile')}>{p[k][lang] ? <LinkedText text={p[k][lang]} /> : <span className="italic text-muted">{t('fieldMissing')}</span>}</Field>
      ))}
    </div>
  );
  return <div className="rm-bi">{col('en', 'en')}{col('zh', 'zh-Hant-TW')}</div>;
}

function BriefMoves({ item, changed }) {
  const { t, pick } = useI18n();
  const r = item.record;
  return (
    <div className={`flex flex-col gap-2${changed.has('moves') ? ' rm-changed' : ''}`}>
      <span className="rm-fl text-label text-muted">{changed.has('moves') && <Tag variant="warn" sm>{t('fieldChanged')}</Tag>} {t('fieldMoves', { n: (r.moves ?? []).length })}</span>
      <ul className="flex flex-col gap-1.5">
        {(r.moves ?? []).map((m) => (
          <li key={m.event_id} className="flex flex-wrap items-center gap-2 text-meta">
            <EvidenceId id={m.event_id} />{m.response && <ResponseChip value={m.response} />}
            {(m.rec_ids ?? []).length > 0 && <span className="text-label text-muted">{t('fieldCards')}: {m.rec_ids.join(', ')}</span>}
          </li>
        ))}
      </ul>
      {(r.watch_next ?? []).length > 0 && (
        <div className={`flex flex-col gap-1${changed.has('watch_next') ? ' rm-changed' : ''}`}>
          <span className="text-label text-muted">{t('watchNext')}</span>
          <ul className="flex flex-col gap-1 text-meta">{r.watch_next.map((w, i) => <li key={i}><span className="tnum text-muted">{w.date}</span> <LinkedText text={pick(w, 'label')} /></li>)}</ul>
        </div>
      )}
    </div>
  );
}

function RuleLine({ ok, okText, badText }) {
  return ok
    ? <p className="rm-rule-ok"><CircleCheck size={15} aria-hidden />{okText}</p>
    : <p className="rm-rule-bad"><TriangleAlert size={15} aria-hidden />{badText}</p>;
}

function Ratings({ item, codes }) {
  const { t } = useI18n();
  const r = item.record;
  const others = codes.filter((c) => !['rule_verdict_mismatch', 'rule_monitoring_mismatch', 'rule_likelihood_mismatch'].includes(c) && !c.startsWith('issue_'));
  let facts = null, rule = null;
  if (item.kind === 'verdict') {
    const computed = verdictFor(r.cooperation_value, r.competition_pressure);
    facts = <><dt>{t('cooperation_value')}</dt><dd><Rating value={r.cooperation_value} tone="partner" /></dd><dt>{t('competition_pressure')}</dt><dd><Rating value={r.competition_pressure} tone="rival" /></dd><dt>{t('verdict')}</dt><dd><VerdictBadge verdict={r.verdict} size="sm" /></dd></>;
    rule = <RuleLine ok={computed === r.verdict} okText={t('ruleMatches', { value: t(`v_${computed}`) })} badText={t('ruleStated', { stated: t(`v_${r.verdict ?? 'none'}`), rule: t(`v_${computed}`) })} />;
  } else if (item.kind === 'outlet') {
    facts = (
      <>
        <dt>{t('market_commonality')}</dt><dd><Rating value={r.market_commonality} /></dd>
        <dt>{t('resource_similarity')}</dt><dd><Rating value={r.resource_similarity} /></dd>
        {r.outlet !== 'ETtoday' && <><dt>{t('monitoring_priority')}</dt><dd><MonitorTag value={r.monitoring_priority} /></dd></>}
        <dt>{t('awareness')}</dt><dd><Rating value={r.awareness} /></dd>
        <dt>{t('motivation')}</dt><dd><Rating value={r.motivation} /></dd>
        <dt>{t('capability')}</dt><dd><Rating value={r.capability} /></dd>
        <dt>{t('response_likelihood')}</dt><dd><Rating value={r.response_likelihood} /></dd>
      </>
    );
    if (r.outlet === 'ETtoday') rule = <p className="text-muted">{t('ruleOwnOutlet')}</p>;
    else {
      const m = monitoringFor(r.market_commonality, r.resource_similarity);
      const l = likelihoodFor(r.awareness, r.motivation, r.capability);
      rule = (
        <>
          <RuleLine ok={m === r.monitoring_priority} okText={t('ruleMatches', { value: t(`m_${m ?? 'null'}`) })} badText={t('rule_monitoring_mismatch')} />
          <RuleLine ok={l === r.response_likelihood} okText={t('ruleMatches', { value: t(`r_${l}`) })} badText={t('rule_likelihood_mismatch')} />
        </>
      );
    }
  } else if (item.kind === 'rec') {
    const issues = codes.filter((c) => c.startsWith('issue_'));
    facts = (
      <>
        <dt>{t('impact')}</dt><dd>{t(`r_${r.impact}`)}</dd>
        <dt>{t('feasibility')}</dt><dd>{t(`r_${r.feasibility}`)}</dd>
        <dt>{t('priority')}</dt><dd><PriorityChip value={r.priority} /></dd>
        {r.horizon && <><dt>{t('fieldHorizon')}</dt><dd>{t(r.horizon)}</dd></>}
        {r.lever && <><dt>{t('lever')}</dt><dd>{t(`lever_${r.lever}`)}</dd></>}
        <dt>{t('verdict')}</dt><dd>{r.verdict ? <VerdictBadge verdict={r.verdict} size="sm" /> : '—'}</dd>
      </>
    );
    rule = issues.length
      ? issues.map((c) => <RuleLine key={c} ok={false} badText={t(c)} />)
      : <RuleLine ok okText={t('ruleMatches', { value: t(`p_${priorityFor(r.impact, r.feasibility)}`) })} />;
  } else {
    rule = <p className="text-muted">{t('ruleNoneBrief')}</p>;
  }
  return (
    <>
      {facts && <dl className="facts [grid-template-columns:minmax(120px,auto)_minmax(0,1fr)]">{facts}</dl>}
      {rule}
      {others.map((c) => <RuleLine key={c} ok={false} badText={t(c)} />)}
      {codes.length === 0 && item.kind !== 'brief' && <span className="sr-only">{t('rulesPass')}</span>}
      {codes.length === 0 && item.kind === 'brief' && <RuleLine ok okText={t('rulesPass')} />}
    </>
  );
}

function Evidence({ item, data }) {
  const { t, pick, actor } = useI18n();
  const [all, setAll] = useState(false);
  const ids = evidenceOf(item);
  const events = new Map((data.events ?? []).map((e) => [e.event_id, e]));
  const figures = new Map((data.figures ?? []).map((f) => [f.figure_id, f]));
  if (!ids.length) return <p className="text-muted">{t('evNone')}</p>;
  const shown = all ? ids : ids.slice(0, EV_SHOWN);
  return (
    <>
      <div>
        {shown.map((id) => {
          const e = events.get(id), f = figures.get(id);
          const text = e ? `${actor(e.actor)} · ${pick(e, 'summary') ?? ''} · ${e.event_date}` : f ? `${f.subject} · ${f.metric}${f.period ? ` · ${f.period}` : ''}` : null;
          const tier = e?.source_tier ?? f?.source_tier;
          return (
            <div key={id} className="rm-ev">
              <EvidenceId id={id} />
              <span className="rm-ev-t" title={text ?? undefined}>{text ?? <Tag variant="danger" sm>{t('evNotInData')}</Tag>}</span>
              {tier != null ? <Tag sm>{t('tier')} {tier}</Tag> : <span />}
            </div>
          );
        })}
      </div>
      {ids.length > EV_SHOWN && !all && <Button variant="link" size="sm" onClick={() => setAll(true)}>{t('evShowAll', { n: ids.length })}</Button>}
    </>
  );
}

const DECISION_ICON = { approve: Check, reject: X, request_changes: MessageSquareWarning, revised: RefreshCw, 'apply-review': Check };

function SignOffs({ item, log }) {
  const { t } = useI18n();
  const r = item.record;
  const T = log.status === 'ready';
  const approveRow = (name) => itemHistory(item.id, log.rows).find((x) => x.decision === 'approve' && x.reviewer === name);
  return (
    <>
      {item.approvals.length === 0 && item.status !== 'rejected' && <p className="text-muted">{t('notSignedYet')}</p>}
      <ul className="flex flex-col gap-1.5">
        {item.approvals.map((name) => {
          const row = T ? approveRow(name) : null;
          return <li key={name} className="rm-signoff"><Check size={14} className="rm-good" aria-hidden /><span><strong>{name}</strong> · {t('decision_approve')}{row ? ` · ${taipeiTime(row.time)}` : r.approved_date ? ` · ${r.approved_date}` : ''}</span></li>;
        })}
        {item.status === 'rejected' && (
          <li className="rm-signoff flex-col !gap-1"><span className="inline-flex items-center gap-2"><X size={14} className="rm-danger" aria-hidden /><strong>{r.rejected_by ?? '—'}</strong> · {t('decision_reject')}</span>{r.rejected_reason && <span className="rm-note">{r.rejected_reason}</span>}</li>
        )}
      </ul>
      {T && logGap(item, log.rows) && <p className="rm-gapnote"><TriangleAlert size={13} aria-hidden />{t('logGap')}</p>}
      {log.status !== 'ready' && <p className="text-label text-muted">{t('signoffsCurrentOnly')}</p>}
    </>
  );
}

function History({ item, log }) {
  const { t } = useI18n();
  if (log.status === 'loading') return <p className="text-muted">{t('loading')}</p>;
  if (log.status !== 'ready') return <p className="text-label text-muted">{t('historyUnavailable')}</p>;
  const rows = itemHistory(item.id, log.rows);
  if (!rows.length) return <p className="text-muted">{t('historyNoneItem')}</p>;
  return (
    <ul className="rm-hist">
      {rows.map((x, i) => {
        const Icon = DECISION_ICON[x.decision] ?? Check;
        return <li key={i}><span className="tnum">{taipeiTime(x.time)}</span><span>{x.reviewer}</span><span className="inline-flex items-center gap-1"><Icon size={12} aria-hidden />{t(`decision_${x.decision.replace('-', '_')}`)}</span>{x.job && <span className="rm-id">{x.job}</span>}</li>;
      })}
    </ul>
  );
}

const NEED_KEY = { revised: 'needRevised', second: 'needSecond', first: 'needFirst', changes: 'needAgent', rejected: 'needReopen', done: null };
const STATUS_TAG = (item, t) => {
  if (item.status === 'rejected') return <Tag variant="danger" sm>{t('rejectedShort')}</Tag>;
  if (item.approvals.length >= 2) return <Tag variant="good" sm>{t('statusFull')}</Tag>;
  if (item.approvals.length === 1) return <Tag variant="warn" sm>{t(item.status === 'approved' ? 'statusApprovedOne' : 'statusDraftOne')}</Tag>;
  return <Tag variant="draft" sm>{t('statusDraft')}</Tag>;
};

/** Read-only detail of one item, with the decision dock (dev, server answering) or a read-only footer. */
export default function ItemInspector({ item, data, log, apiRef, onDecided, getOrder }) {
  const i18n = useI18n();
  const { t } = i18n;
  const r = useReview();
  const toast = useToast();
  const { isSample } = useDash();
  const flag = log.status === 'ready' ? revisedFlag(item.id, log.rows, r.jobs) : null;
  const changed = changedBase(flag?.fields);
  const codes = ruleChecks(item, data);
  const rec = item.record;
  const copyLink = () => navigator.clipboard?.writeText(window.location.href).then(() => toast.show(t('linkCopied'), { ms: 3000 }), () => {});
  const needKey = NEED_KEY[item.group ?? item.bucket];
  const showRevision = !!(rec.change_request || flag || (r.jobs ?? []).some((j) => j.item === item.id));
  const fKey = footerKey(r, isSample);

  return (
    <div className="rm-insp">
      <div className="rm-pane-body">
        <div className="rm-insp-head">
          <div className="rm-crumb">
            <span>{t(`kind_${item.kind}`)} · {item.key}</span>
            {item.kind === 'outlet' && rec.outlet === 'ETtoday' && <Tag sm>{t('ownOutlet')}</Tag>}
            <span className="flex-1" />
            <Tag variant="id" sm>{item.id}</Tag>
            <Button variant="ghost" size="sm" onClick={copyLink}><Link2 size={14} aria-hidden />{t('copyLink')}</Button>
          </div>
          <h2 id="rm-insp-title" tabIndex={-1}><ItemTitle item={item} i18n={i18n} size={16} /></h2>
          <div className="rm-statusline">
            {STATUS_TAG(item, t)}
            <Pips approvals={item.approvals} />
            <span>{signedText(item, t)}</span>
            {item.inconsistent && <Tag variant="warn" sm>{t('statusInconsistent')}</Tag>}
            {needKey && <span className="ms-auto font-semibold text-ink">{t(needKey)}</span>}
          </div>
        </div>

        <div className="rm-insp-body">
          {showRevision && (
            <section className="rm-sec" aria-labelledby="rm-sec-rev">
              <h3 id="rm-sec-rev">{t('inspRevision')}</h3>
              {flag && <p className="notice !py-2"><RefreshCw size={14} aria-hidden /><span>{t('revisedFlag', { agent: r.agentName?.(flag.agent) ?? flag.agent, time: taipeiTime(flag.at) })}{flag.fields?.length ? ` ${t('changedFields', { fields: [...changed].join(', ') })}` : ''}</span></p>}
              {rec.change_request && <p className="rm-note"><MessageSquareWarning size={14} className="inline align-[-2px] me-1 rm-warn-ink" aria-hidden />{t('inspChangeNote', { who: rec.change_request.by, note: rec.change_request.note })}</p>}
              <ItemJobs item={item} titleOf={(id) => (id === item.id ? shortTitle(item, i18n) : id)} />
            </section>
          )}
          <section className="rm-sec" aria-labelledby="rm-sec-claim"><h3 id="rm-sec-claim">{t('inspClaim')}</h3><Claim item={item} changed={changed} /></section>
          <section className="rm-sec" aria-labelledby="rm-sec-rules"><h3 id="rm-sec-rules">{t('inspRules')}</h3><Ratings item={item} codes={codes} /></section>
          <section className="rm-sec" aria-labelledby="rm-sec-ev"><h3 id="rm-sec-ev">{t('inspEvidenceN', { n: evidenceOf(item).length })}</h3><Evidence item={item} data={data} /></section>
          <section className="rm-sec" aria-labelledby="rm-sec-sign"><h3 id="rm-sec-sign">{t('inspSignoffs')}</h3><SignOffs item={item} log={log} /></section>
          <section className="rm-sec" aria-labelledby="rm-sec-hist"><h3 id="rm-sec-hist">{t('inspHistory')}</h3><History item={item} log={log} /></section>
        </div>
      </div>
      {fKey ? <ReadOnlyFooter reasonKey={fKey} /> : <DecisionPanel item={item} apiRef={apiRef} onDecided={onDecided} getOrder={getOrder} />}
    </div>
  );
}

export function EmptyInspector({ kind = 'select', id, onBack }) {
  const { t } = useI18n();
  return (
    <div className="rm-insp"><div className="rm-pane-body"><div className="rm-section-pad">
      <h2 id="rm-insp-title" tabIndex={-1} className="sr-only">{t('inspTitleEmpty')}</h2>
      <State kind="empty" action={onBack && <Button size="sm" onClick={onBack}>{t('inspBack')}</Button>}>{kind === 'missing' ? t('inspNotFound', { id }) : t('inspSelect')}</State>
    </div></div></div>
  );
}
