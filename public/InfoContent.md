## [ABOUT] - About

THE FINALS Tracker is an unofficial, community-run tracker for the ranked leaderboard of THE FINALS. It was previously called the OG Club Dashboard and lived at ogclub.s4nt0s.eu. Old links redirect here.

### What it tracks

*   **Leaderboard:** the live ranked top 10,000, refreshed about every 20 minutes, plus the final standings of every season since the Open Beta.
*   **Rank graphs:** each player's rank and rank score over time, from Season 5 onwards.
*   **Player history:** a player's standings across seasons, with name changes, linked platform names and club moves.
*   **Clubs:** clubs ranked by their members' combined rank score, from Season 5 onwards.
*   **Events:** name changes, club moves, large rank score adjustments and suspected bans, from Season 7 onwards.
*   **Spray patterns:** recoil patterns measured from in-game footage, with a practice trainer.
*   **Data Vault:** an offline viewer for the GDPR export Embark sends you. Nothing is uploaded.

+++Where the data comes from+++

The leaderboard, clubs, graphs and events are all built from Embark's public ranked leaderboard.

A suspected ban means a high-ranked player disappeared from the leaderboard. It is an inference, not a statement from Embark, and it is marked resolved if the player reappears.

This site is not affiliated with Embark Studios.

## [TIPS] - Tips & Tricks

Here are a few tips to help you get the most out of the site.

+++Advanced Searching+++

The search bars on this site support a powerful syntax to help you find exactly what you're looking for. The rules are consistent everywhere.

*   **Exact Club Search**
    To find players in one specific club, enclose the club tag in full brackets.
    *   Example: `[OG]` will only show members of the [OG] club.

*   **Partial Club Search (Starts With)**
    To find clubs that start with certain letters, use an opening bracket.
    *   Example: `[OG` will show members from clubs like [OG], [OGRE], etc.

*   **Partial Club Search (Ends With)**
    To find clubs that end with certain letters, use a closing bracket.
    *   Example: `G]` will show members from clubs like [OG], [FROG], etc.

*   **No Club Search**
    To find all players who are not currently in a club, simply search for empty brackets.
    *   Example: `[]`

*   **Combined Search**
    You can combine any club syntax with a player name to narrow down your results. The order doesn't matter.
    *   Example: `[OG] 00` finds players named "00" within the [OG] club.
    *   Example: `[] et` finds players named "et" who are not in a club.

*   **General Search**
    If you search without any brackets, the query will match text found in a player's Embark ID, their linked platform names (Steam, PSN, Xbox), or their club tag.
    *   Example: `bali` will find the player `Balise#2431`, a player with the Steam name `Balius`, or even a player in a club like `[BALI]`.

+++Official Clubs Explained+++

Some club tags on the leaderboard are highlighted in teal, like this: `official:[TS] TEAM SECRET` — hover over one to see the organisation's full name.

These are **official clubs**: esports organisations and other partners that Embark has manually verified inside the game (Team Secret, TSM, Fnatic, Spacestation, DRG, and so on). The highlight comes straight from Embark's own leaderboard data, so a regular club cannot fake it by renaming itself.

### Why do two different clubs sometimes share one tag?

Club tags are normally unique — first come, first served. But when the official club programme launched, some desirable tags were already owned by regular player clubs. Take TS as an example:

*   The **original club** `club:[TS]` is a regular, player-made club. It claimed the tag first and still owns it. Its tag renders plainly.
*   When the esports organisation **Team Secret** entered the game officially, Embark created a brand-new club for them and applied a manual **display override**, letting it *show* as [TS] as well — even though, technically, it does not own that tag. Its members wear the highlighted version: `official:[TS] TEAM SECRET`

So when you see both a plain [TS] and a teal [TS] on the leaderboard, that is not a bug: they are two entirely separate clubs that Embark permits to display the same tag. The highlight and its hover tooltip are what tell them apart. The same applies to a handful of other tags, such as [TSM] and [KCP].

Because they really are separate clubs, the Clubs view ranks an official club on its own row — an organisation's score is never pooled with the unrelated club that shares its displayed tag. Club events (joins, leaves, renames) show the same teal highlight whenever the club involved is official.

One nuance for historical seasons: clubs are shown with the tag they actually wore **at the time**. Team Secret's club, for example, spent Season 9 as `official:[TSORG] TEAM SECRET` — its [TS] display override did not exist yet (in leaderboards) — so that is exactly what the Season 9 views show, teal highlight included. The hover tooltip still names the organisation, which is how you can tell it is the same club that displays as [TS] today.

## [OG] - The OG Club

The 'Original Goats' [OG] is a community of dedicated, high-skill players in The Finals. This site began as the club's stats page, and the club roster is still here under Members. We are actively looking for members who share our passion for competitive play and good sportsmanship.

+++How to Join+++

### The Club Is Currently Closed

The OG Club is **not open to general applications**. There is no application form or recruiter to message. You can only join through one of the two routes below.

### Route 1 — Vouch + Activity

You must be **directly vouched by an existing OG member**, and you must also meet the activity requirement:

*   **Competitive Rank:** Have finished at least **Diamond in one of the last two competitive seasons**.

A vouch alone is not enough without the rank, and the rank alone is not enough without a vouch.

### Route 2 — Established Community Member

The requirements above may be waived for established figures in The Finals community, such as:

*   A **streamer** / content creator
*   A **community moderator**
*   A **developer**
*   A **professional player**

### Community Expectations

These rules of conduct apply to all members:

1.  **Fair Play:** Members are not expected to help eachother in public matches. Do whatever you like, do not get upset if you're griefed by a fellow member.
2.  **Good Reputation:** Be a respectable and non-toxic player. The use of exploits or cheating is strictly forbidden.
3.  **Perpetual Requirements:** These standards are continuous. Failing to uphold them during your time in the club may result in removal.

+++Club Governance+++

For simplicity and to foster a connected environment, the club operates directly out of the Ruby Grind Discord server.

While our club has designated admins who hold power to make decisions, we are founded on the principle of community governance. Any member of the OG Club is free to make an appeal regarding an administrative decision.

At that point, the final decision will be made democratically by the OG Club members via a poll. This ensures that while our admins can lead effectively, the ultimate authority rests with the community.

## [API] - API Documentation

This site is powered by a public API. Below are the details for developers who wish to interact with the data programmatically.
```http
https://thefinals-api.s4nt0s.eu
```

The previous address, `https://api.ogclub.s4nt0s.eu`, still works.

#### Core Concepts

*   **Seasons:** The API's data is partitioned by "seasons". Each season has a unique `id` and `name`. The frontend will need to allow users to select a season, especially for viewing player graphs. The current season is `12`. (as this is written)
*   **Player Identity:** A player is identified by an "Embark ID" (e.g., `Username#1234`). Players can change their Embark ID. The backend tracks these changes using a permanent, internal ID. API responses will always provide the player's *current* Embark ID, along with their name change history where relevant.
*   **Public Authentication:** The `/graph` endpoint is a POST request and requires a public auth token to be sent in the request body. (This endpoint still has token in case of floods in future)

---

#### 1. Get Leaderboard

*   **Endpoint:** `GET /leaderboard`
*   **Auth:** None.
*   **Purpose:** Fetches the current state of the main "Ranked" leaderboard. The backend strictly validates this data, filtering out anomalies or invalid Embark IDs before caching.
*   **Caching:** The API uses the `Expires` HTTP header to control client-side caching based on data freshness:
    *   **Fresh Data:** Defaults to a 20-minute cache duration (aligned with the data source).
    *   **Stale Data:** If the backend fails to fetch new data, it serves the last known valid snapshot (`kv-cache-fallback`) with a reduced 2-minute cache duration.
*   **Response Structure:**
    ```typescript
    interface LeaderboardResponse {
      data: PlayerEntry[];
      source: 'kv-cache' | 'kv-cache-fallback';

      // Unix timestamp of the actual data content. 
      // This only updates when the leaderboard rankings/scores actually change.
      timestamp: number;

      // Unix timestamp of the last successful check against the Embark API.
      // This acts as a "heartbeat". If this is recent but 'timestamp' is old, 
      // it means the system is working but the leaderboard hasn't changed.
      lastCheck: number;
    }

    interface PlayerEntry {
      rank: number;
      change: number; // Rank change within last 24h
      name: string; // Embark ID
      leagueNumber: number;
      rankScore: number;
      steamName?: string | null;
      psnName?: string | null;
      xboxName?: string | null;
      clubTag?: string | null;
      clubUUId?: string | null;
      // Present ONLY when the player's club is an Embark-designated official
      // club; the value is the org's display name (e.g. "Fnatic").
      // Absent for everyone else. Note club tags are NOT unique: an official
      // org and an unrelated player club can share a tag (Embark gives orgs a
      // manual override tag in-game)
      officialClubName?: string;
    }
    ```

#### 2. Get Player History Graph

*   **Endpoint:** `POST /graph`
*   **Auth:** Required.
*   **Purpose:** Fetches a specific player's rank and score history for a given season. This is the primary endpoint for building player profile pages with historical graphs.
*   **Request Body:**
    ```json
    {
      "embarkId": "00#0000", // A player's Embark ID (current or historical)
      "seasonId": 10, // Optional. Defaults to the current season if not provided.
      "token": "not-secret" // The required auth token.
    }
    ```
*   **Success (200 OK) Response Structure:**
    ```typescript
    interface GraphResponse {
      // The player's most current known Embark ID for the *requested* season.
      currentEmbarkId: string;

      // A chronological feed of all significant events for this player in this season.
      // This includes 'NAME_CHANGE', 'CLUB_CHANGE', 'SUSPECTED_BAN', and 'RS_ADJUSTMENT' events.
      // This field replaces the previous `nameHistory` field, as `NAME_CHANGE` events are now part of this array.
      // The structure of each entry is identical to the `EventEntry` from the main `/events` endpoint.
      events: EventEntry[];
      
      // The season ID for which data is being returned.
      seasonId: number;
      
      // A list of all seasons this player has data for. Use this to populate a season selector dropdown.
      availableSeasons: {
        id: number;
        name: string;
        // The player's most current Embark ID for THAT specific season.
        // Use this ID when making a subsequent graph request for that season.
        embarkId: string;
      }[];
      
      // The core time-series data for the graph.
      data: {
        rank: number;
        rankScore: number;
        timestamp: number; // Unix timestamp
        scoreChanged: boolean; // True if the score is different from the previous data point. Useful for highlighting changes on a graph.
      }[];
    }
    ```
*   **Not Found (404) Response Structure:**
    This occurs if the player has no data for the *requested* season. The `availableSeasons` key is still returned if the player was found in other seasons, which is useful for redirecting the user.
    ```typescript
    interface GraphNotFoundResponse {
      error: string; // e.g., "Not Found: Player has no data recorded for Season 10."
      embarkId: string; // The ID that was searched for.
      seasonId: number; // The season that was searched for.
      availableSeasons: {
        id: number;
        name: string;
        // The player's most current Embark ID for THAT specific season.
        // Use this ID when making a subsequent graph request for that season.
        embarkId: string;
      }[];
    }
    ```

#### 3. Get Recent Events

*   **Endpoint:** `GET /events/:seasonId?`
*   **Auth:** None.
*   **Purpose:** Fetches a feed of all significant player events (name changes, suspected bans, etc.) for a given season. This is for a live "event feed" on the site. If `:seasonId` is omitted, it defaults to the current season.
*   **Path Parameters:**
    *   `seasonId` (optional, number): The ID of the season to fetch events for (e.g., `10`). Only seasons with event tracking support (Season 7 and newer) will return data.
*   **Response Structure:**
    ```typescript
    interface EventsResponse {
      data: EventEntry[];
      source: 'db';
      timestamp: number; // Unix timestamp of when the response was generated.
    }

    // Generic Event structure. The `details` object changes based on `event_type`.
    interface EventEntry {
      id: number | string; // Unique ID for the event. (Club Renames use string IDs)
      event_type: 'NAME_CHANGE' | 'SUSPECTED_BAN' | 'RS_ADJUSTMENT' | 'CLUB_CHANGE' | 'CLUB_RENAME';
      start_timestamp: number; // Unix timestamp when the event occurred.
      // For `SUSPECTED_BAN` events, this marks the time the player reappeared on the leaderboard.
      // A non-null value indicates the ban/disappearance event is resolved. This could mean the
      // player was unbanned, or they have climbed back onto the leaderboard after a significant
      // rank score loss that was initially (and incorrectly) flagged as a ban.
      end_timestamp: number | null;
      current_embark_id: string | null; // The player's current name. Null for Club Renames.
      details: NameChangeDetails | SuspectedBanDetails | RsAdjustmentDetails | ClubChangeDetails | ClubRenameDetails;
    }

    // OFFICIAL CLUB DECORATION: the `*_official_name` fields on the payloads
    // below are added at serve time when the club behind the matching UUID is
    // an Embark-designated official club (see `officialClubName` on the
    // Leaderboard endpoint). They are simply absent otherwise, and reflect the
    // club's CURRENT official status applied to historical events.
    ```
*   **Event `details` Payloads:**

    1.  **`NAME_CHANGE`**: A player changed their Embark ID.
        ```typescript
        interface NameChangeDetails {
          old_name: string;
          new_name: string;
          rank: number;
          rank_score: number;
          old_club_tag: string | null;
          new_club_tag: string | null;
          // UUIDs are provided if the player is in a club.
          // If the player moved clubs, both are present. If they stayed in the same club, only 'club_uuid' might be present.
          old_club_uuid?: string; 
          new_club_uuid?: string;
          club_uuid?: string;
          old_club_official_name?: string;
          new_club_official_name?: string;
          club_official_name?: string;
        }
        ```

    2.  **`SUSPECTED_BAN`**: A high-ranked player disappeared from the leaderboard under suspicious circumstances.
        ```typescript
        interface SuspectedBanDetails {
          last_known_name: string;
          last_known_rank: number;
          last_known_rank_score: number;
          last_known_club_tag: string | null;
          club_uuid: string | null;
          club_official_name?: string;
          // The following fields are ONLY present if the event is resolved (i.e., end_timestamp on the parent EventEntry is not null).
          reappeared_at_rank?: number;
          reappeared_at_rank_score?: number;
          // This field is ONLY present if the player reappeared with a different name.
          // When present, it signifies that a name change occurred while the player was off-leaderboard,
          // resolving the ban event. 'last_known_name' acts as the old name, and 'reappeared_as_name' is the new name.
          reappeared_as_name?: string;
        }
        // NOTE: An event of this type is considered "resolved" or "over" when its `end_timestamp`
        // is set. This signifies the player has reappeared on the ranked leaderboard. When this happens,
        // the `details` object is expanded with their rank and score upon returning.
        ```

    3.  **`RS_ADJUSTMENT`**: A player's Rank Score changed by an unusually large amount between updates. This can happen in two ways, distinguished by the `is_off_leaderboard` flag.
        ```typescript
        // A discriminated union is used for this event type.
        // Check for the existence and value of `is_off_leaderboard` to know which payload you received.
        type RsAdjustmentDetails = OnLeaderboardAdjustmentDetails | OffLeaderboardAdjustmentDetails;
        
        // --- CASE 1: Player remains ON the leaderboard ---
        // Occurs when a player's score changes dramatically but they are still on the ranked leaderboard.
        interface OnLeaderboardAdjustmentDetails {
          is_off_leaderboard?: false; // This flag will be absent or explicitly false.
          name: string;
          change: number; // e.g., -5000 or +4000
          old_score: number;
          new_score: number;
          old_rank: number;
          new_rank: number;
          club_tag: string | null;
          club_uuid: string | null;
          club_official_name?: string;
        }
        
        // --- CASE 2: Player falls OFF the leaderboard ---
        // Occurs when a high-ranked player vanishes from the main ranked leaderboard but is still
        // detected on other leaderboards (e.g., World Tour). This implies a massive RS loss, not a ban.
        interface OffLeaderboardAdjustmentDetails {
          is_off_leaderboard: true;
          name: string;
          old_score: number;
          old_rank: number;
          // A calculated value representing the smallest possible score loss for the player to have fallen off the board.
          // This is useful for display (e.g., "Lost at least 4500 RS").
          minimum_loss: number;
          club_tag: string | null;
          club_uuid: string | null;
          club_official_name?: string;
        }
        ```

    4.  **`CLUB_CHANGE`**: A player changed their club affiliation.
        ```typescript
        interface ClubChangeDetails {
          name: string;
          old_club: string | null;
          new_club: string | null;
          rank: number; // The player's rank at the time of the change.
          rank_score: number; // The player's rank score at the time of the change.
          old_club_uuid: string | null;
          new_club_uuid: string | null;
          old_club_official_name?: string;
          new_club_official_name?: string;
          is_mass_change?: boolean; // [DEPRECATED] No longer used in Season 9+ | Previously used to flag a clubwide rename.
        }
        ```

    5.  **`CLUB_RENAME`**: A global event indicating that a specific club UUID has changed its Tag. This event is injected into the feed dynamically and is not attached to a specific player ID.
        ```typescript
        interface ClubRenameDetails {
          old_club_tag: string;
          new_club_tag: string;
          club_uuid: string;
          club_official_name?: string;
        }
        ```

#### 4. Get Season Cutoffs (Top 500) - Under development

*   **Endpoint:** `GET /graph/cutoffs/:seasonId?`
*   **Auth:** None.
*   **Purpose:** Fetches the historical curve of the Top 500 Rank Score cutoff for a given season in 12-hour increments. This is used to plot the "Top 500 Threshold" line on player profile graphs. If `:seasonId` is omitted, it defaults to the current season.
*   **Path Parameters:**
    *   `seasonId` (optional, number): The ID of the season to fetch cutoff data for (e.g., `10`).
*   **Response Structure:**
    ```typescript
    interface CutoffResponse {
      seasonId: number;
      data: CutoffDataPoint[];
    }

    interface CutoffDataPoint {
      timestamp: number; // Unix timestamp marking the end of the 12-hour bucket
      cutoff: number; // The Rank Score required to enter the Top 500 at this time
      
      // True if the data point is a statistical estimate due to legacy API tracking limitations
      // (primarily occurs in Season 5 through mid-Season 7). The frontend should ideally 
      // render these specific segments as dashed or dotted lines.
      estimated: boolean; 
    }
    ```

---

## [SOURCE] - Open Source

I believe in transparency and community collaboration. For this reason, the frontend of this web application is fully open source. The backend API remains private for security and stability reasons.

You can view the code, report issues, or contribute on our GitHub repository:

-   **Frontend Repository:** [GitHub](https://github.com/S4N-T0S/TF-Clubweb)
-   **Recoil Analyser:** [GitHub](https://github.com/S4N-T0S/recoil-analyser)

The Recoil Analyser is the tool I built to capture and process in-game footage into the data that powers the **Spray Patterns** page.

I welcome and appreciate contributions from the community!