import { world, system, Player, GameMode } from "@minecraft/server";
//dead entity
world.afterEvents.entityDie.subscribe((data) => {
    try {
        const deadEntity = data?.deadEntity
        const dim = deadEntity?.dimension
        const location = deadEntity?.location

        //duolingo death
        if (deadEntity.typeId === "os:duolingo_owl") {
            deadEntity.runCommandAsync(`summon os:duolingo_muscle`)
        }
    } catch { }
})