import { describe, it, expect, beforeEach, vi } from "vitest";
import { Player, RoleName, ScoredPlayer, Sign } from "../src/types";
import { LineupBuilder } from "../src/lineup/lineupBuilder";
import { applySettings, resolveSettings } from "../src/config/settings";

function sp(fullName: string, score: number, sign: Sign | null = null): ScoredPlayer {
    return { player: { fullName, sign } as unknown as Player, score, statScore: score, traitScore: 0, signScore: 0, connectionScore: 0 };
}

/** One star who can play libero or OH, another libero or MB (same trade-off as a real roster). */
function rankings(sign: Sign | null): Record<RoleName, ScoredPlayer[]> {
    return {
        setter: [sp("S1", 66, sign)],
        outsideHitter: [sp("StarA", 88, sign), sp("OH1", 78, sign), sp("OH2", 71, sign)],
        middleBlocker: [sp("StarB", 85, sign), sp("MB1", 72, sign), sp("MB2", 71, sign)],
        oppositeHitter: [sp("OP1", 72, sign)],
        libero: [sp("StarA", 84, sign), sp("StarB", 78, sign)],
    };
}
const build = (roleWeights: Partial<Record<RoleName, number>>, sign: Sign | null = null) => {
    applySettings(resolveSettings({ lineup: { roleWeights } }));
    return new LineupBuilder(rankings(sign)).buildFiveOneLineup().lineup;
};

beforeEach(() => applySettings(resolveSettings({})));

describe("role weights of the 5-1", () => {
    for (const sign of [null, "Virgo"] as (Sign | null)[]) {
        it(`neutral weights: best plain total (${sign ? "with" : "without"} signs)`, () => {
            const l = build({}, sign);
            // 85 (MB) + 84 (libero) + 71 (OH2) beats 72 (MB1) + 78 (libero) + 88 (OH).
            expect(l["Libero"]!.player.fullName).toBe("StarA");
            expect(l["Back Middle Blocker"]!.player.fullName).toBe("StarB");
        });

        it(`lighter middle blockers: the stars move, scores stay unweighted (${sign ? "with" : "without"} signs)`, () => {
            const l = build({ middleBlocker: 0.5 }, sign);
            expect(l["Front Outside Hitter"]!.player.fullName).toBe("StarA");
            expect(l["Libero"]!.player.fullName).toBe("StarB");
            expect(l["Back Middle Blocker"]!.score).toBe(72);
            expect(l["Front Middle Blocker"]!.score).toBe(71);
        });
    }

    it("a weight of 0 or less is refused", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        expect(resolveSettings({ lineup: { roleWeights: { middleBlocker: 0 } } }).lineup.roleWeights.middleBlocker).toBe(1);
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });
});
