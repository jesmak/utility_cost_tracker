/* The little of Home Assistant a card needs, so the unmaintained custom-card-helpers isn't a dependency. */

/** An entity's entry in the frontend's registry, which leaves out a disabled one. */
interface EntityRegistryEntry {
    entity_id: string;
    device_id?: string | null;
    platform: string;
    translation_key?: string | null;
}

interface DeviceRegistryEntry {
    id: string;
    config_entries: string[];
}

export interface HomeAssistant {
    states?: Record<string, unknown>;
    entities?: Record<string, EntityRegistryEntry | undefined>;
    devices?: Record<string, DeviceRegistryEntry | undefined>;
    callWS?<T>(message: Record<string, unknown>): Promise<T>;
    language?: string;
    locale?: { language?: string };
    config?: { time_zone?: string };
}

export interface LovelaceCardConfig {
    type: string;
    [key: string]: unknown;
}

/** A tap, hold or double tap action, which Home Assistant's own handler reads. */
export interface ActionConfig {
    action: string;
    [key: string]: unknown;
}
