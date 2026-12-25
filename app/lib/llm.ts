import { OpenRouter } from '@openrouter/sdk';
import type { ChatContentItems } from '@openrouter/sdk/models';
import { z } from 'zod';

const MODEL = 'openai/gpt-5.6-luna';

const EventOrNotSchema = z.object({ isEvent: z.boolean() });

export const CAMPUSES = ['brandon', 'dale_mabry', 'plantcity', 'southshore', 'ybor', 'hawkslanding'] as const;

const EventInfoSchema = z.object({
  name: z.string().nullable(),
  description: z.string().nullable(),
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
  campus: z.enum(CAMPUSES).nullable(),
  location: z.string().nullable(),
});

const EventListSchema = z.object({ events: z.array(EventInfoSchema) });

export type EventInfo = z.infer<typeof EventInfoSchema>;

const EVENT_INFO_JSON_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: ['string', 'null'] },
    description: { type: ['string', 'null'] },
    startTime: { type: ['string', 'null'] },
    endTime: { type: ['string', 'null'] },
    campus: { type: ['string', 'null'], enum: [...CAMPUSES, null] },
    location: { type: ['string', 'null'] },
  },
  required: ['name', 'description', 'startTime', 'endTime', 'campus', 'location'],
  additionalProperties: false,
};

// Scraped posts carry ~16k chars of comments, tagged users and CDN URLs; the model only needs these.
const POST_FIELDS_FOR_MODEL = ['caption', 'timestamp', 'alt', 'ownerFullName', 'ownerUsername', 'locationName'] as const;

function compactPost(post: unknown): unknown {
  if (typeof post !== 'object' || post === null) {
    return post;
  }

  const source = post as Record<string, unknown>;
  const compact: Record<string, unknown> = {};

  for (const field of POST_FIELDS_FOR_MODEL) {
    if (source[field] !== undefined && source[field] !== null && source[field] !== '') {
      compact[field] = source[field];
    }
  }

  return compact;
}

export type LLMAnalyzerConstructor = {
  apiKey?: string;
  passData?: unknown;

};

export class LLMAnalyzer {

  private apiKey: string;
  private passData: unknown;

  constructor(options: LLMAnalyzerConstructor = {}) {

    const apiKey = options.apiKey ?? process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      throw new Error("OpenRouter key is required!");
    }

    this.apiKey = apiKey;
    this.passData = options.passData ?? "error";

  }

  private async userContent(): Promise<ChatContentItems[]> {

    const content: ChatContentItems[] = [
      { type: 'text', text: JSON.stringify(compactPost(this.passData)) },
    ];

    const displayUrl =
      typeof this.passData === 'object' && this.passData !== null && 'displayUrl' in this.passData
        ? this.passData.displayUrl
        : undefined;

    if (typeof displayUrl !== 'string') {
      return content;
    }

    try {
      const image = await fetch(displayUrl);

      if (!image.ok) {
        return content;
      }

      const mimeType = image.headers.get('content-type') ?? 'image/jpeg';
      const base64 = Buffer.from(await image.arrayBuffer()).toString('base64');

      content.push({
        type: 'image_url',
        imageUrl: { url: `data:${mimeType};base64,${base64}`, detail: 'high' },
      });
    } catch {
      return content;
    }

    return content;
  }

  private async completeJson(systemPrompt: string, schemaName: string, schema: Record<string, unknown>): Promise<unknown> {

    const client = new OpenRouter({
        apiKey: this.apiKey,
    });

    const response = await client.chat.send({
        chatRequest: {
          model: MODEL,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: await this.userContent() },
          ],
          responseFormat: {
            type: 'json_schema',
            jsonSchema: { name: schemaName, strict: true, schema },
          },
        },
    });

    if (!('choices' in response)) {
      throw new Error('Unexpected streaming response from OpenRouter');
    }

    const content = response.choices[0]?.message.content;

    if (typeof content !== 'string') {
      throw new Error('Empty response from OpenRouter');
    }

    return JSON.parse(content);
  }

  async eventOrNot(): Promise<boolean> {

    const result = await this.completeJson(PROMPT_eventOrNot, 'event_or_not', {
      type: 'object',
      properties: { isEvent: { type: 'boolean' } },
      required: ['isEvent'],
      additionalProperties: false,
    });

    return EventOrNotSchema.parse(result).isEvent;

  }

  async extractEvents(): Promise<EventInfo[]> {

    const result = await this.completeJson(PROMPT_extractEvents, 'event_list', {
      type: 'object',
      properties: { events: { type: 'array', items: EVENT_INFO_JSON_SCHEMA } },
      required: ['events'],
      additionalProperties: false,
    });

    return EventListSchema.parse(result).events;

  }
}


const PROMPT_eventOrNot = `
You classify Instagram posts made by student organizations at Hillsborough College. You get the post's caption, timestamp and alt text, along with the post's image. Decide whether the post announces at least one specific event that students could attend: something with a date (and usually a time and place). Read any text printed on the image itself - flyers usually carry the date, time, and location there rather than in the caption.

Answer true for single-event flyers and for schedules or collages that list several dated events (for example, a "week of welcome" calendar). Answer false for recaps of past events, photo dumps, congratulations, member spotlights, and general promotion with no date. When unsure, answer true.

Respond with a JSON object of the form {"isEvent": true} or {"isEvent": false}.
`

const PROMPT_extractEvents = `

You extract structured event details from Instagram posts made by student organizations at Hillsborough College. You are given the post's caption, timestamp and alt text together with the post's image, and must return the details of every event the post announces. The image is usually a flyer: read the text printed on it carefully, since the date, time, and location are often only there and not in the caption. When the caption and the flyer disagree, trust the flyer.

Return {"events": [...]}, with one entry per distinct event. A flyer for a single event gives one entry. A schedule or calendar that lists different activities on different days gives one entry per activity. Return an empty list if the post does not announce an event with a date (a recap, a photo dump, or general promotion).

Rules for each entry:
- name: a short, human-readable title for the event. Do not include hashtags, emojis, or the organization's handle.
- description: 1-3 sentences summarizing what the event is, in plain prose. You may pull wording directly from the caption, but strip hashtags, emojis, and handles. Do not include the event's date, start/end time, or location in the description; those belong in their own fields.
- startTime / endTime: ISO 8601 timestamps with an offset, in Eastern Time (e.g. "2026-03-14T18:00:00-04:00"). Any time shown on the flyer or in the caption is already Eastern Time, so use it exactly as written and only attach the correct offset (-05:00 for EST, -04:00 for EDT). The post's own timestamp tells you roughly when it was published; use it to infer the year, and assume the event is in the future relative to that. If a start time is given but no end time, set endTime to one hour after the start. If no time of day is given but a date is, use T00:00:00 for the start and null for the end.
- campus: exactly one of these lowercase values, or null if the campus is not stated or clearly implied:
  - "brandon" for Brandon Campus
  - "dale_mabry" for Dale Mabry Campus
  - "plantcity" for Plant City Campus
  - "southshore" for Southshore Campus
  - "ybor" for Ybor Campus
  - "hawkslanding" for Hawks Landing
- location: the specific spot within the campus. Prefer the building and room designation (for example, "STU 104"), including an auditorium or hall name if one is given. If no room or building is listed, use the street address printed on the flyer or in the caption. Null if neither is stated.

Use null for anything the post does not state. Do not guess, do not invent details, and do not fill a field with text like "TBD" or "unknown".
`
