export const serviceCalls: { service: "apify" | "openrouter" | "supabase"; input: unknown }[] = [];

const rows: Record<string, unknown[]> = {
    organizers: [{ id: 1, name: "Chess Club", location: null, socialLinks: { instagram: "https://www.instagram.com/chess" } }],
};

export class ApifyClient {
    actor() {
        return {
            call: async (input: unknown) => {
                serviceCalls.push({ service: "apify", input });
                return { defaultDatasetId: "dataset" };
            },
        };
    }

    dataset() {
        return { listItems: async () => ({ items: [] }) };
    }
}

export class OpenRouter {
    chat = {
        send: async (input: unknown) => {
            serviceCalls.push({ service: "openrouter", input });
            throw new Error("No post should reach the model in these tests");
        },
    };
}

export function createClient() {
    return {
        from(table: string) {
            serviceCalls.push({ service: "supabase", input: table });
            const result = Promise.resolve({ data: rows[table] ?? [], error: null });
            const query = Object.assign(result, {
                select: () => query,
                not: () => query,
                eq: () => query,
            });
            return query;
        },
    };
}
