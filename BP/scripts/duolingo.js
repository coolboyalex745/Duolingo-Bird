import { world, system, Player, GameMode } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

const questions = [
    {
        spanish: "Implora por misericordia",
        answers: ["Feed the dog", "Call your mom", "Beg for mercy", "Run away"],
        correct: 2
    },
    {
        spanish: "Libera a mi familia",
        answers: ["Call the cops", "Buy my bread", "Save the bees", "Free my family"],
        correct: 3
    },
    {
        spanish: "¿Dónde están los documentos secretos?",
        answers: ["Where is the cheese?", "Where are the secret documents?", "Who is the president?", "What is your name?"],
        correct: 1
    },
    {
        spanish: "No sobrevivirás esta noche",
        answers: ["You won't survive tonight", "You look great today", "You have five lives", "Do not forget the milk"],
        correct: 0
    },
    {
        spanish: "Mi paciencia se está agotando",
        answers: ["The plane is delayed", "My soup is cold", "My patience is running out", "My dog ate the homework"],
        correct: 2
    },
    {
        spanish: "No puedes esconderte para siempre",
        answers: ["You need a shower", "We love Mondays", "You can't hide forever", "Never stop dreaming"],
        correct: 2
    },
    {
        spanish: "¿Crees que esto es un juego?",
        answers: ["Is this the library?", "Are you a duck?", "Can I eat this?", "Do you think this is a game?"],
        correct: 3
    },
    {
        spanish: "El contrato ha sido firmado",
        answers: ["The contract has been signed", "She likes frogs", "I lost my keys", "I want tacos"],
        correct: 0
    },
    {
        spanish: "Los ojos que ves no son humanos",
        answers: ["You're very tall", "Turn left at the tree", "My fish is smart", "The eyes you see are not human"],
        correct: 3
    },
    {
        spanish: "El ritual comienza al anochecer",
        answers: ["Dinner is at six", "I own five hats", "The fish sings at dawn", "The ritual begins at dusk"],
        correct: 3
    }
];

const cooldowns = new Map();

system.runInterval(() => {
    const duoEntities = [...world.getDimension("overworld").getEntities({ type: "os:duolingo_owl" })];

    for (const duo of duoEntities) {
        const nearbyPlayers = [...world.getPlayers()].filter(p => {
            const dx = p.location.x - duo.location.x;
            const dz = p.location.z - duo.location.z;
            const distance = Math.sqrt(dx * dx + dz * dz);
            return (
                distance < 6 &&
                !cooldowns.has(p.name) &&
                p.getGameMode() !== GameMode.creative
            );
        });

        if (nearbyPlayers.length === 0) continue;

        const target = nearbyPlayers[0];
        openQuiz(target, duo);
        cooldowns.set(target.name, Date.now() + 300000); // 5 minutes
        system.runTimeout(() => cooldowns.delete(target.name), 6000); // Clear after 6 seconds
    }
}, 40);

function openQuiz(player, owl, retries = 3) {
    const q = questions[Math.floor(Math.random() * questions.length)];
    const form = new ActionFormData()
        .title("Translate")
        .body(`"${q.spanish}"`)
        .button(q.answers[0])
        .button(q.answers[1])
        .button(q.answers[2])
        .button(q.answers[3]);

    form.show(player).then(res => {
        if (res.canceled) {
            if (retries > 0) {
                system.runTimeout(() => openQuiz(player, owl, retries - 1), 20); // Retry in 1 second
            } else {
                owl.runCommandAsync(`say ${player.name}, you can't escape Duo.`);
                player.addTag("duo_target");
            }
            return;
        }

        if (res.selection === q.correct) {
            owl.runCommandAsync(`say ${player.name} lives... for now.`);
        } else {
            owl.runCommandAsync(`say ${player.name} hasn't been doing their lessons.`);
            player.addTag("duo_target");
        }
    });
}

const activeShooters = new Map();

function shootPlayer(owl, target) {
    if (!owl || !target || !(target instanceof Player)) return;
    if (activeShooters.has(target.name)) return;

    const intervalId = system.runInterval(() => {
        if (!target || target.isDead || !owl || owl.isDead) {
            system.clearRun(intervalId);
            activeShooters.delete(target.name);
            return;
        }

        const owlStillExists = [...world.getDimension("overworld").getEntities({
            type: "os:duolingo_owl",
            name: owl.name
        })].length > 0;

        if (!owlStillExists) {
            system.clearRun(intervalId);
            activeShooters.delete(target.name);
            return;
        }

        owl.runCommand(`execute as @e[type=os:duolingo_owl,name="${owl.name}"] at @s run summon os:white_dot ~ ~1 ~`);
    }, 10);

    activeShooters.set(target.name, intervalId);
}

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
    if (hitEntity.typeId === "os:duolingo_owl" && damagingEntity instanceof Player) {
        hitEntity.runCommand(`say ${damagingEntity.name}, you dare hit Duo?!`);
        shootPlayer(hitEntity, damagingEntity);
    }
});

world.afterEvents.entityDie.subscribe(event => {
    const { deadEntity } = event;
    if (!(deadEntity instanceof Player)) return;

    if (deadEntity.hasTag("duo_target")) {
        system.runTimeout(() => {
            const player = [...world.getPlayers()].find(p => p.name === deadEntity.name);
            if (player) player.removeTag("duo_target");
        }, 40);
    }
});