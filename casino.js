// casino.js
    // Game logic for all Arcane Casino ("The Crooked Card") minigames:
    // Blackjack ("Arcane 21"), 5-Card Draw Poker ("Wizard's Folly"),
    // Slots ("Arcane Slots"), Baccarat ("Banker's Favor"), Roulette ("Spinner of Fate"),
    // and Roguelike Blackjack ("Le Tricheur").

    // =============================================================================
    // SECTION 1: SHARED CARD CONSTANTS & DECK UTILITIES
    // =============================================================================

    // Canonical Poker rank order (index + 2 gives rank value 2..14)
    const CARD_VALUES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    const CARD_SUITS = ['♠', '♥', '♦', '♣'];

    /**
     * Returns the Poker rank of a card face ('2' -> 2 ... '10' -> 10, 'J' -> 11, 'Q' -> 12, 'K' -> 13, 'A' -> 14).
     */
    function getPokerCardRank(value) {
        const idx = CARD_VALUES.indexOf(value);
        return idx === -1 ? 0 : idx + 2;
    }

    const MASTER_CARD_LIST = [];
    (function buildMasterCardList() {
        const allValues = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        for (const suit of CARD_SUITS) {
            for (const value of allValues) {
                let weight = parseInt(value, 10);
                if (value === 'J' || value === 'Q' || value === 'K') weight = 10;
                if (value === 'A') weight = 11;
                MASTER_CARD_LIST.push({ value, suit, weight });
            }
        }
    })();

    let roguelikeShopActiveDrawer = 'passives';

    window.setRoguelikeShopDrawer = function(drawerName) {
        roguelikeShopActiveDrawer = drawerName;
        renderRoguelikeShop();
    };

    /**
     * Builds a deck according to DECK_DEFINITIONS (defaults to standard 52-card deck).
     * Automatically includes Jokers if the player owns the "Jokers Wild" Patron Skill.
     */
    function createDeck(deckKey = 'base_deck') {
        const deck = [];
        const definition = (typeof DECK_DEFINITIONS !== 'undefined' && DECK_DEFINITIONS[deckKey])
            ? DECK_DEFINITIONS[deckKey]
            : { composition: { values: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], suits: CARD_SUITS } };

        const comp = definition.composition;
        const multipliers = comp.card_multipliers || {};

        for (const suit of comp.suits) {
            for (const value of comp.values) {
                let weight = parseInt(value, 10);
                if (value === 'J' || value === 'Q' || value === 'K') weight = 10;
                if (value === 'A') weight = 11;

                const count = multipliers[value] || 1;
                for (let i = 0; i < count; i++) {
                    deck.push({ value, suit, weight, uniqueId: _makeCardUid('deck') });
                }
            }
        }

        if (comp.special_cards) {
            for (const card of comp.special_cards) {
                for (let i = 0; i < card.count; i++) {
                    deck.push({
                        value: card.value,
                        suit: card.suit,
                        weight: card.weight,
                        id: card.id,
                        uniqueId: _makeCardUid(card.id || 'spec')
                    });
                }
            }
        }

        // Add Jokers if the player holds the Jokers Wild Patron Skill (excluded on Glass Deck)
        if (deckKey !== 'glass_deck' && player && hasPatronSkill(player.roguelikeBlackjackState, 'Jokers Wild')) {
            deck.push({ value: 'Joker', suit: 'JOKER_RED', weight: 12, id: 'joker_red', uniqueId: _makeCardUid('joker') });
            deck.push({ value: 'Joker', suit: 'JOKER_BLACK', weight: 12, id: 'joker_black', uniqueId: _makeCardUid('joker') });
        }

        return deck;
    }

    /**
     * Shuffles a deck array in place using Fisher-Yates.
     */
    function shuffleDeck(deck) {
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
    }

    /**
     * Calculates Blackjack hand total, handling flexible Aces (11 -> 1) and Blight cards
     * (a Blight card is worth 0 and doubles the weight of the immediately following card).
     */
    function calculateHandValue(hand) {
        let value = 0;
        let aceCount = 0;
        let blightMultiplier = 1;

        for (const card of hand) {
            if (!card) continue;

            if (card.id === 'blight' || card.value === 'Blight') {
                blightMultiplier = 2;
                continue;
            }

            const effectiveWeight = (card.weight || 0) * blightMultiplier;
            blightMultiplier = 1;

            value += effectiveWeight;
            if (card.value === 'A') aceCount++;
        }

        while (value > 21 && aceCount > 0) {
            value -= 10;
            aceCount--;
        }

        return value;
    }

    // =============================================================================
    // SECTION 2: BLACKJACK ("ARCANE 21")
    // =============================================================================

    let blackjackState = {
        deck: [],
        playerHand: [],
        dealerHand: [],
        bet: 0,
        gamePhase: 'betting',
        statusMessage: 'Place your bet to begin.'
    };

    function startBlackjack(betAmount) {
        if (!betAmount || betAmount <= 0 || isNaN(betAmount)) {
            blackjackState.statusMessage = "You must bet something!";
            updateBlackjackUI();
            return;
        }
        if (player.gold < betAmount) {
            blackjackState.statusMessage = "Not enough gold for that bet.";
            updateBlackjackUI();
            return;
        }

        player.gold -= betAmount;
        player.lastCasinoBet = betAmount;

        blackjackState = {
            deck: createDeck('base_deck'),
            playerHand: [],
            dealerHand: [],
            bet: betAmount,
            gamePhase: 'playerTurn',
            statusMessage: 'Your turn. Hit or Stand?'
        };
        shuffleDeck(blackjackState.deck);

        blackjackState.playerHand.push(blackjackState.deck.pop());
        blackjackState.dealerHand.push(blackjackState.deck.pop());
        blackjackState.playerHand.push(blackjackState.deck.pop());
        blackjackState.dealerHand.push(blackjackState.deck.pop());

        const playerValue = calculateHandValue(blackjackState.playerHand);
        if (playerValue === 21) {
            if (calculateHandValue(blackjackState.dealerHand) === 21) {
                blackjackState.statusMessage = 'Push! You both have Blackjack. Bet returned.';
                blackjackState.gamePhase = 'results';
                player.gold += blackjackState.bet;
            } else {
                blackjackState.statusMessage = 'Blackjack! You win!';
                blackjackState.gamePhase = 'results';
                player.gold += Math.floor(betAmount * 2.5);
            }
        }

        updateBlackjackUI();
        updateStatsView();
    }

    function playerHit() {
        if (blackjackState.gamePhase !== 'playerTurn') return;
        blackjackState.playerHand.push(blackjackState.deck.pop());

        const playerValue = calculateHandValue(blackjackState.playerHand);
        if (playerValue > 21) {
            blackjackState.statusMessage = `Bust! You lose ${blackjackState.bet} G.`;
            blackjackState.gamePhase = 'results';
            logAllyDialogueChance(player.npcAlly, 'ON_IDLE');
        } else if (playerValue === 21) {
            blackjackState.statusMessage = "21! Dealer's turn.";
            updateBlackjackUI();
            playerStand();
            return;
        } else {
            blackjackState.statusMessage = 'Your turn. Hit or Stand?';
        }
        updateBlackjackUI();
    }

    async function playerStand() {
        if (blackjackState.gamePhase !== 'playerTurn') return;
        blackjackState.gamePhase = 'dealerTurn';
        blackjackState.statusMessage = 'Dealer is playing...';
        updateBlackjackUI();

        while (calculateHandValue(blackjackState.dealerHand) < 17) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            blackjackState.dealerHand.push(blackjackState.deck.pop());
            updateBlackjackUI();
        }
        determineWinner();
    }

    function determineWinner() {
        const playerScore = calculateHandValue(blackjackState.playerHand);
        const dealerScore = calculateHandValue(blackjackState.dealerHand);

        if (dealerScore > 21) {
            blackjackState.statusMessage = `Dealer busts! You win ${blackjackState.bet * 2} G!`;
            player.gold += blackjackState.bet * 2;
        } else if (playerScore > dealerScore) {
            blackjackState.statusMessage = `You win! You get ${blackjackState.bet * 2} G!`;
            player.gold += blackjackState.bet * 2;
        } else if (dealerScore > playerScore) {
            blackjackState.statusMessage = `Dealer wins. You lose ${blackjackState.bet} G.`;
        } else {
            blackjackState.statusMessage = 'Push! Your bet is returned.';
            player.gold += blackjackState.bet;
        }

        blackjackState.gamePhase = 'results';
        updateBlackjackUI();
        updateStatsView();
    }

    // =============================================================================
    // SECTION 3: 5-CARD DRAW POKER ("WIZARD'S FOLLY")
    // =============================================================================

    let pokerState = {
        deck: [],
        playerHand: [],
        dealerHand: [],
        bet: 0,
        pot: 0,
        gamePhase: 'betting',
        statusMessage: 'Place your ante to play.',
        playerDiscards: []
    };

    function startPoker(ante) {
        if (!ante || ante <= 0 || isNaN(ante)) {
            pokerState.statusMessage = "You must bet something!";
            updatePokerUI();
            return;
        }
        if (player.gold < ante) {
            pokerState.statusMessage = "Not enough gold for the ante.";
            updatePokerUI();
            return;
        }

        player.gold -= ante;
        player.lastCasinoAnte = ante;

        const newDeck = createDeck('base_deck');
        shuffleDeck(newDeck);

        pokerState = {
            deck: newDeck,
            playerHand: [],
            dealerHand: [],
            bet: ante,
            pot: ante,
            gamePhase: 'drawing',
            statusMessage: 'Select cards to discard (0-5), then hit Draw.',
            playerDiscards: []
        };

        for (let i = 0; i < 5; i++) {
            pokerState.playerHand.push(pokerState.deck.pop());
            pokerState.dealerHand.push(pokerState.deck.pop());
        }

        updatePokerUI();
        updateStatsView();
    }

    async function playerDraw() {
        if (pokerState.gamePhase !== 'drawing') return;

        const discardCount = pokerState.playerDiscards.length;
        pokerState.playerHand = pokerState.playerHand.filter((_, i) => !pokerState.playerDiscards.includes(i));
        pokerState.playerDiscards = [];
        pokerState.statusMessage = `You discarded ${discardCount} card(s).`;
        updatePokerUI();

        await new Promise(resolve => setTimeout(resolve, 1000));

        for (let i = 0; i < discardCount; i++) {
            if (pokerState.deck.length === 0) {
                addToLog("Reshuffling deck...", "text-gray-400");
                pokerState.deck = createDeck('base_deck');
                shuffleDeck(pokerState.deck);
            }
            pokerState.playerHand.push(pokerState.deck.pop());
        }

        pokerState.statusMessage = 'You drew new cards. Dealer is thinking...';
        updatePokerUI();

        await new Promise(resolve => setTimeout(resolve, 1500));
        dealerDrawAI();
    }

    async function dealerDrawAI() {
        const dealerEval = evaluatePokerHand(pokerState.dealerHand);
        let cardsToDiscard = [];

        // Ranks: 0=High Card, 1=One Pair, 2=Two Pair, 3=Three of a Kind, 4+=Straight or better
        if (dealerEval.rank >= 4) {
            cardsToDiscard = [];
        } else if (dealerEval.draws.fourToFlush.length > 0) {
            cardsToDiscard = dealerEval.draws.fourToFlush;
        } else if (dealerEval.draws.fourToStraight.length > 0) {
            cardsToDiscard = dealerEval.draws.fourToStraight;
        } else if (dealerEval.rank === 3) {
            // Three of a Kind: keep the trips, discard the 2 kickers
            cardsToDiscard = pokerState.dealerHand
                .map((card, i) => (getPokerCardRank(card.value) !== dealerEval.primaryWeight ? i : -1))
                .filter(i => i !== -1);
        } else if (dealerEval.rank === 2) {
            // Two Pair: keep both pairs, discard the 1 odd kicker
            cardsToDiscard = pokerState.dealerHand
                .map((card, i) => {
                    const r = getPokerCardRank(card.value);
                    return (r !== dealerEval.primaryWeight && r !== dealerEval.secondaryWeight) ? i : -1;
                })
                .filter(i => i !== -1);
        } else if (dealerEval.rank === 1) {
            // One Pair: keep the pair, discard the 3 kickers
            cardsToDiscard = pokerState.dealerHand
                .map((card, i) => (getPokerCardRank(card.value) !== dealerEval.primaryWeight ? i : -1))
                .filter(i => i !== -1);
        } else {
            // High Card: keep 2 highest cards, discard 3 lowest
            const sorted = pokerState.dealerHand
                .map((card, i) => ({ rank: getPokerCardRank(card.value), i }))
                .sort((a, b) => b.rank - a.rank);
            cardsToDiscard = sorted.slice(2).map(item => item.i);
        }

        pokerState.dealerHand = pokerState.dealerHand.filter((_, i) => !cardsToDiscard.includes(i));
        pokerState.statusMessage = `Dealer discarded ${cardsToDiscard.length} card(s).`;
        updatePokerUI();

        await new Promise(resolve => setTimeout(resolve, 1200));

        for (let i = 0; i < cardsToDiscard.length; i++) {
            if (pokerState.deck.length === 0) {
                pokerState.deck = createDeck('base_deck');
                shuffleDeck(pokerState.deck);
            }
            pokerState.dealerHand.push(pokerState.deck.pop());
        }

        pokerState.statusMessage = 'Dealer drew new cards. Showdown!';
        updatePokerUI();

        await new Promise(resolve => setTimeout(resolve, 1200));
        determinePokerWinner();
    }

    function determinePokerWinner() {
        const playerEval = evaluatePokerHand(pokerState.playerHand);
        const dealerEval = evaluatePokerHand(pokerState.dealerHand);

        let outcome = 0; // 1 = win, -1 = loss, 0 = push
        if (playerEval.rank !== dealerEval.rank) {
            outcome = playerEval.rank > dealerEval.rank ? 1 : -1;
        } else if (playerEval.primaryWeight !== dealerEval.primaryWeight) {
            outcome = playerEval.primaryWeight > dealerEval.primaryWeight ? 1 : -1;
        } else if (playerEval.secondaryWeight !== dealerEval.secondaryWeight) {
            outcome = playerEval.secondaryWeight > dealerEval.secondaryWeight ? 1 : -1;
        } else {
            // Tie-break on remaining sorted kickers
            const maxK = Math.min(playerEval.kickers.length, dealerEval.kickers.length);
            for (let i = 0; i < maxK; i++) {
                if (playerEval.kickers[i].weight !== dealerEval.kickers[i].weight) {
                    outcome = playerEval.kickers[i].weight > dealerEval.kickers[i].weight ? 1 : -1;
                    break;
                }
            }
        }

        if (outcome === 0) {
            pokerState.statusMessage = `Push! ${playerEval.handName} vs ${dealerEval.handName}. Bet returned.`;
            player.gold += pokerState.pot;
        } else if (outcome > 0) {
            const winnings = pokerState.pot * 2;
            pokerState.statusMessage = `You win! ${playerEval.handName} beats ${dealerEval.handName}. You win ${winnings} G!`;
            player.gold += winnings;
        } else {
            pokerState.statusMessage = `You lose. ${dealerEval.handName} beats ${playerEval.handName}. You lose ${pokerState.pot} G.`;
        }

        pokerState.gamePhase = 'results';
        updatePokerUI();
        updateStatsView();
    }

    /**
     * Evaluates a standard 5-card Poker hand using true Poker ranks (2..14)
     * instead of Blackjack weights, fixing Straight, Royal Flush, and AI kicker bugs.
     */
    function evaluatePokerHand(hand) {
        const ranks = hand.map(c => getPokerCardRank(c.value)).sort((a, b) => a - b);
        const suits = hand.map(c => c.suit);
        const isFlush = suits.length === 5 && suits.every(s => s === suits[0]);

        // Check Ace-low straight (2, 3, 4, 5, A) and standard consecutive straight
        const isAceLowStraight = ranks.join(',') === '2,3,4,5,14';
        const isStandardStraight = ranks.length === 5 && ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1);
        const isStraight = isAceLowStraight || isStandardStraight;

        // --- Draw Detection (for Dealer AI) ---
        const suitCounts = {};
        suits.forEach(s => { suitCounts[s] = (suitCounts[s] || 0) + 1; });
        const fourToFlushSuit = Object.keys(suitCounts).find(s => suitCounts[s] === 4);
        const fourToFlushDiscard = fourToFlushSuit
            ? [hand.findIndex(c => c.suit !== fourToFlushSuit)]
            : [];

        let fourToStraightDiscard = [];
        const uniqueRanks = [...new Set(ranks)].sort((a, b) => a - b);
        const isFourConsecutive = (arr) => arr.length === 4 && arr[1] - arr[0] === 1 && arr[2] - arr[1] === 1 && arr[3] - arr[2] === 1;

        if (uniqueRanks.length === 4 && isFourConsecutive(uniqueRanks)) {
            // One duplicate card; discard the second occurrence
            const seen = new Set();
            const dupIndex = hand.findIndex(c => {
                const r = getPokerCardRank(c.value);
                if (seen.has(r)) return true;
                seen.add(r);
                return false;
            });
            if (dupIndex !== -1) fourToStraightDiscard = [dupIndex];
        } else if (uniqueRanks.length === 5) {
            for (let i = 0; i < 5; i++) {
                const subset = uniqueRanks.filter((_, idx) => idx !== i);
                if (isFourConsecutive(subset)) {
                    const outlierRank = uniqueRanks[i];
                    const idx = hand.findIndex(c => getPokerCardRank(c.value) === outlierRank);
                    if (idx !== -1) fourToStraightDiscard = [idx];
                    break;
                }
            }
        }

        const draws = { fourToFlush: fourToFlushDiscard, fourToStraight: fourToStraightDiscard };

        // --- Straight Flush & Royal Flush ---
        if (isStraight && isFlush) {
            if (ranks.join(',') === '10,11,12,13,14') {
                return { rank: 9, handName: 'Royal Flush', primaryWeight: 14, secondaryWeight: 0, kickers: [], draws };
            }
            const highCard = isAceLowStraight ? 5 : ranks[4];
            return { rank: 8, handName: 'Straight Flush', primaryWeight: highCard, secondaryWeight: 0, kickers: [], draws };
        }

        // --- Rank Frequencies ---
        const counts = {};
        hand.forEach(card => { counts[card.value] = (counts[card.value] || 0) + 1; });

        const pairs = [];
        const kickers = [];
        let threes = null;
        let fours = null;

        for (const value in counts) {
            const weight = getPokerCardRank(value);
            if (counts[value] === 4) fours = { value, weight };
            else if (counts[value] === 3) threes = { value, weight };
            else if (counts[value] === 2) pairs.push({ value, weight });
            else kickers.push({ value, weight });
        }

        pairs.sort((a, b) => b.weight - a.weight);
        kickers.sort((a, b) => b.weight - a.weight);

        if (fours) {
            return { rank: 7, handName: 'Four of a Kind', primaryWeight: fours.weight, secondaryWeight: kickers[0]?.weight || 0, kickers, draws };
        }
        if (threes && pairs.length > 0) {
            return { rank: 6, handName: 'Full House', primaryWeight: threes.weight, secondaryWeight: pairs[0].weight, kickers: [], draws };
        }
        if (isFlush) {
            const sortedKickers = hand.map(c => ({ value: c.value, weight: getPokerCardRank(c.value) })).sort((a, b) => b.weight - a.weight);
            return { rank: 5, handName: 'Flush', primaryWeight: sortedKickers[0].weight, secondaryWeight: 0, kickers: sortedKickers, draws };
        }
        if (isStraight) {
            const highCard = isAceLowStraight ? 5 : ranks[4];
            return { rank: 4, handName: 'Straight', primaryWeight: highCard, secondaryWeight: 0, kickers: [], draws };
        }
        if (threes) {
            return { rank: 3, handName: 'Three of a Kind', primaryWeight: threes.weight, secondaryWeight: 0, kickers, draws };
        }
        if (pairs.length === 2) {
            return { rank: 2, handName: 'Two Pair', primaryWeight: pairs[0].weight, secondaryWeight: pairs[1].weight, kickers, draws };
        }
        if (pairs.length === 1) {
            return { rank: 1, handName: 'One Pair', primaryWeight: pairs[0].weight, secondaryWeight: 0, kickers, draws };
        }

        return {
            rank: 0,
            handName: 'High Card',
            primaryWeight: kickers[0]?.weight || 0,
            secondaryWeight: 0,
            kickers,
            draws
        };
    }

    // =============================================================================
    // SECTION 4: SLOT MACHINE ("ARCANE SLOTS")
    // =============================================================================

    const SLOT_SYMBOL_HEIGHT = 128; // Matches .reel-symbol height (128px) in index.html

    const REELS = [
        '🍒', '🍒', '🍒', '🍒', '🍒', '🍒', // 6 Cherries
        '🧈', '🧈', '🧈', '🧈',             // 4 Bars
        '7️⃣', '7️⃣', '7️⃣',                   // 3 Sevens
        '💰', '💰',                         // 2 Moneybags
        '💎'                                // 1 Diamond
    ];

    const PAYTABLE = {
        '💎💎💎': 500,
        '💰💰💰': 100,
        '7️⃣7️⃣7️⃣': 75,
        '🧈🧈🧈': 25,
        '🍒🍒🍒': 10,
        '🍒🍒_': 5,
        '🍒__': 2
    };

    let slotState = {
        reels: ['❓', '❓', '❓'],
        bet: 10,
        gamePhase: 'betting',
        statusMessage: 'Place your bet to spin.'
    };

    function startSlots(betAmount) {
        if (!betAmount || betAmount <= 0 || isNaN(betAmount)) {
            slotState.statusMessage = "You must bet something!";
            updateSlotUI();
            return;
        }
        if (player.gold < betAmount) {
            slotState.statusMessage = "Not enough gold for that bet.";
            updateSlotUI();
            return;
        }

        player.gold -= betAmount;
        player.lastCasinoBet = betAmount;
        slotState.bet = betAmount;
        slotState.gamePhase = 'spinning';
        slotState.statusMessage = 'Spinning...';

        updateStatsView();
        updateSlotUI();

        const strips = [
            document.getElementById('reel-strip-0'),
            document.getElementById('reel-strip-1'),
            document.getElementById('reel-strip-2')
        ];

        strips.forEach(strip => {
            if (strip) strip.classList.add('spinning');
        });

        setTimeout(() => determineSlotWinner(strips), 1500);
    }

    function spinReels() {
        return [
            REELS[Math.floor(Math.random() * REELS.length)],
            REELS[Math.floor(Math.random() * REELS.length)],
            REELS[Math.floor(Math.random() * REELS.length)]
        ];
    }

    function determineSlotWinner(strips) {
        const finalReels = spinReels();
        slotState.reels = finalReels;

        const [r1, r2, r3] = finalReels;
        const cherryCount = finalReels.filter(s => s === '🍒').length;
        let winKey = '';

        // Fixed 'BAR' -> '🧈' so triple Bars actually pay out 25x
        if (r1 === '💎' && r2 === '💎' && r3 === '💎') winKey = '💎💎💎';
        else if (r1 === '💰' && r2 === '💰' && r3 === '💰') winKey = '💰💰💰';
        else if (r1 === '7️⃣' && r2 === '7️⃣' && r3 === '7️⃣') winKey = '7️⃣7️⃣7️⃣';
        else if (r1 === '🧈' && r2 === '🧈' && r3 === '🧈') winKey = '🧈🧈🧈';
        else if (cherryCount === 3) winKey = '🍒🍒🍒';
        else if (cherryCount === 2) winKey = '🍒🍒_';
        else if (cherryCount === 1) winKey = '🍒__';

        const winnings = PAYTABLE[winKey] ? slotState.bet * PAYTABLE[winKey] : 0;
        const finalMsg = winnings > 0 ? `You won ${winnings} G!` : `You lost ${slotState.bet} G.`;

        stopReel(strips, 0, finalReels, winnings, winKey, finalMsg);
    }

    function stopReel(strips, reelIndex, finalReels, winnings, winKey, statusMessage) {
        if (reelIndex >= 3) {
            setTimeout(() => {
                if (winnings > 0) {
                    player.gold += winnings;
                    addToLog(`You hit ${winKey} and won ${winnings} G!`, 'text-green-400');
                } else {
                    addToLog(`The reels stop. You lost ${slotState.bet} G.`, 'text-red-400');
                }

                slotState.gamePhase = 'results';
                slotState.statusMessage = statusMessage;
                updateSlotUI();
                updateStatsView();
            }, 1500);
            return;
        }

        const strip = strips[reelIndex];
        if (strip) {
            const finalSymbol = finalReels[reelIndex];
            let symbolIndex = REELS.indexOf(finalSymbol);
            if (symbolIndex === -1) symbolIndex = 0;

            const targetIndex = (REELS.length * 2) + symbolIndex;
            const finalY = -(targetIndex * SLOT_SYMBOL_HEIGHT);

            strip.classList.remove('spinning');
            strip.style.transform = `translateY(${finalY}px)`;
        }

        const delay = reelIndex === 1 ? 1000 : 500;
        setTimeout(() => {
            stopReel(strips, reelIndex + 1, finalReels, winnings, winKey, statusMessage);
        }, delay);
    }

    // =============================================================================
    // SECTION 5: BACCARAT ("BANKER'S FAVOR")
    // =============================================================================

    let baccaratState = {
        deck: [],
        playerHand: [],
        bankerHand: [],
        playerScore: 0,
        bankerScore: 0,
        bet: 0,
        betOn: null,
        gamePhase: 'betting',
        statusMessage: 'Place your bet to begin.'
    };

    function calculateBaccaratValue(hand) {
        let value = 0;
        for (const card of hand) {
            if (['J', 'Q', 'K', '10'].includes(card.value)) value += 0;
            else if (card.value === 'A') value += 1;
            else value += card.weight;
        }
        return value % 10;
    }

    async function startBaccarat(betAmount, betOn) {
        if (!betAmount || betAmount <= 0 || isNaN(betAmount)) {
            baccaratState.statusMessage = "You must bet something!";
            updateBaccaratUI();
            return;
        }
        if (player.gold < betAmount) {
            baccaratState.statusMessage = "Not enough gold for that bet.";
            updateBaccaratUI();
            return;
        }

        player.gold -= betAmount;
        player.lastCasinoBet = betAmount;

        baccaratState = {
            deck: createDeck('base_deck'),
            playerHand: [],
            bankerHand: [],
            playerScore: 0,
            bankerScore: 0,
            bet: betAmount,
            betOn,
            gamePhase: 'drawing',
            statusMessage: 'Dealing cards...'
        };
        shuffleDeck(baccaratState.deck);

        updateBaccaratUI();
        updateStatsView();

        const dealOrder = ['playerHand', 'bankerHand', 'playerHand', 'bankerHand'];
        for (const targetHand of dealOrder) {
            await new Promise(resolve => setTimeout(resolve, 400));
            baccaratState[targetHand].push(baccaratState.deck.pop());
            updateBaccaratUI();
        }

        baccaratState.playerScore = calculateBaccaratValue(baccaratState.playerHand);
        baccaratState.bankerScore = calculateBaccaratValue(baccaratState.bankerHand);
        baccaratState.statusMessage = `Player has ${baccaratState.playerScore}, Banker has ${baccaratState.bankerScore}.`;
        updateBaccaratUI();

        if (baccaratState.playerScore >= 8 || baccaratState.bankerScore >= 8) {
            baccaratState.statusMessage = baccaratState.playerScore === baccaratState.bankerScore
                ? "Natural! It's a Tie."
                : `Natural! ${baccaratState.playerScore >= 8 ? 'Player' : 'Banker'} wins.`;
            await new Promise(resolve => setTimeout(resolve, 1200));
            determineBaccaratWinner();
            return;
        }

        await new Promise(resolve => setTimeout(resolve, 1200));
        baccaratDrawingLogic();
    }

    async function baccaratDrawingLogic() {
        let playerDrew = false;
        let playerThirdCard = null;

        if (baccaratState.playerScore <= 5) {
            playerDrew = true;
            playerThirdCard = baccaratState.deck.pop();
            baccaratState.playerHand.push(playerThirdCard);
            baccaratState.playerScore = calculateBaccaratValue(baccaratState.playerHand);
            baccaratState.statusMessage = `Player draws a ${playerThirdCard.value}. Player score: ${baccaratState.playerScore}.`;
        } else {
            baccaratState.statusMessage = `Player stands on ${baccaratState.playerScore}.`;
        }
        updateBaccaratUI();
        await new Promise(resolve => setTimeout(resolve, 1200));

        let bankerDraws = false;
        const bankerScore = baccaratState.bankerScore;
        const thirdCardVal = playerThirdCard
            ? (['10', 'J', 'Q', 'K'].includes(playerThirdCard.value) ? 0 : (playerThirdCard.value === 'A' ? 1 : playerThirdCard.weight))
            : -1;

        if (!playerDrew) {
            bankerDraws = bankerScore <= 5;
        } else if (bankerScore <= 2) {
            bankerDraws = true;
        } else if (bankerScore === 3) {
            bankerDraws = thirdCardVal !== 8;
        } else if (bankerScore === 4) {
            bankerDraws = [2, 3, 4, 5, 6, 7].includes(thirdCardVal);
        } else if (bankerScore === 5) {
            bankerDraws = [4, 5, 6, 7].includes(thirdCardVal);
        } else if (bankerScore === 6) {
            bankerDraws = [6, 7].includes(thirdCardVal);
        }

        if (bankerDraws) {
            const bankerThirdCard = baccaratState.deck.pop();
            baccaratState.bankerHand.push(bankerThirdCard);
            baccaratState.bankerScore = calculateBaccaratValue(baccaratState.bankerHand);
            baccaratState.statusMessage = `Banker draws a ${bankerThirdCard.value}. Banker score: ${baccaratState.bankerScore}.`;
        } else {
            baccaratState.statusMessage = 'Banker stands.';
        }
        updateBaccaratUI();
        await new Promise(resolve => setTimeout(resolve, 1200));

        determineBaccaratWinner();
    }

    function determineBaccaratWinner() {
        const { playerScore: pScore, bankerScore: bScore, betOn, bet } = baccaratState;
        const winner = pScore > bScore ? 'player' : (bScore > pScore ? 'banker' : 'tie');

        if (betOn === winner) {
            let winnings = 0;
            if (winner === 'player') {
                winnings = bet * 2;
                baccaratState.statusMessage = `Player wins! You win ${winnings} G.`;
            } else if (winner === 'banker') {
                winnings = bet + Math.floor(bet * 0.95);
                baccaratState.statusMessage = `Banker wins! You win ${winnings} G.`;
            } else {
                winnings = bet * 9;
                baccaratState.statusMessage = `Tie! You win ${winnings} G!`;
            }
            player.gold += winnings;
        } else if (winner === 'tie') {
            baccaratState.statusMessage = `It's a Tie! Your bet is returned.`;
            player.gold += bet;
        } else {
            baccaratState.statusMessage = `You bet on ${capitalize(betOn)}, but ${capitalize(winner)} won. You lose ${bet} G.`;
        }

        baccaratState.gamePhase = 'results';
        updateBaccaratUI();
        updateStatsView();
    }

    // =============================================================================
    // SECTION 6: ROULETTE ("SPINNER OF FATE")
    // =============================================================================

    let lastSpinCellId = null;

    const ROULETTE_NUMBERS = {
        0:  { color: 'green', isOdd: null,  dozen: null, column: null, range: null },
        1:  { color: 'red',   isOdd: true,  dozen: 1,    column: 1,    range: 'low' },
        2:  { color: 'black', isOdd: false, dozen: 1,    column: 2,    range: 'low' },
        3:  { color: 'red',   isOdd: true,  dozen: 1,    column: 3,    range: 'low' },
        4:  { color: 'black', isOdd: false, dozen: 1,    column: 1,    range: 'low' },
        5:  { color: 'red',   isOdd: true,  dozen: 1,    column: 2,    range: 'low' },
        6:  { color: 'black', isOdd: false, dozen: 1,    column: 3,    range: 'low' },
        7:  { color: 'red',   isOdd: true,  dozen: 1,    column: 1,    range: 'low' },
        8:  { color: 'black', isOdd: false, dozen: 1,    column: 2,    range: 'low' },
        9:  { color: 'red',   isOdd: true,  dozen: 1,    column: 3,    range: 'low' },
        10: { color: 'black', isOdd: false, dozen: 1,    column: 1,    range: 'low' },
        11: { color: 'black', isOdd: true,  dozen: 1,    column: 2,    range: 'low' },
        12: { color: 'red',   isOdd: false, dozen: 1,    column: 3,    range: 'low' },
        13: { color: 'black', isOdd: true,  dozen: 2,    column: 1,    range: 'low' },
        14: { color: 'red',   isOdd: false, dozen: 2,    column: 2,    range: 'low' },
        15: { color: 'black', isOdd: true,  dozen: 2,    column: 3,    range: 'low' },
        16: { color: 'red',   isOdd: false, dozen: 2,    column: 1,    range: 'low' },
        17: { color: 'black', isOdd: true,  dozen: 2,    column: 2,    range: 'low' },
        18: { color: 'red',   isOdd: false, dozen: 2,    column: 3,    range: 'low' },
        19: { color: 'red',   isOdd: true,  dozen: 2,    column: 1,    range: 'high' },
        20: { color: 'black', isOdd: false, dozen: 2,    column: 2,    range: 'high' },
        21: { color: 'red',   isOdd: true,  dozen: 2,    column: 3,    range: 'high' },
        22: { color: 'black', isOdd: false, dozen: 2,    column: 1,    range: 'high' },
        23: { color: 'red',   isOdd: true,  dozen: 2,    column: 2,    range: 'high' },
        24: { color: 'black', isOdd: false, dozen: 2,    column: 3,    range: 'high' },
        25: { color: 'red',   isOdd: true,  dozen: 3,    column: 1,    range: 'high' },
        26: { color: 'black', isOdd: false, dozen: 3,    column: 2,    range: 'high' },
        27: { color: 'red',   isOdd: true,  dozen: 3,    column: 3,    range: 'high' },
        28: { color: 'black', isOdd: false, dozen: 3,    column: 1,    range: 'high' },
        29: { color: 'black', isOdd: true,  dozen: 3,    column: 2,    range: 'high' },
        30: { color: 'red',   isOdd: false, dozen: 3,    column: 3,    range: 'high' },
        31: { color: 'black', isOdd: true,  dozen: 3,    column: 1,    range: 'high' },
        32: { color: 'red',   isOdd: false, dozen: 3,    column: 2,    range: 'high' },
        33: { color: 'black', isOdd: true,  dozen: 3,    column: 3,    range: 'high' },
        34: { color: 'red',   isOdd: false, dozen: 3,    column: 1,    range: 'high' },
        35: { color: 'black', isOdd: true,  dozen: 3,    column: 2,    range: 'high' },
        36: { color: 'red',   isOdd: false, dozen: 3,    column: 3,    range: 'high' }
    };

    const ROULETTE_PAYOUTS = {
        straight: 35,
        col1: 2, col2: 2, col3: 2,
        '1st12': 2, '2nd12': 2, '3rd12': 2,
        low: 1, high: 1, even: 1, odd: 1, red: 1, black: 1
    };

    let rouletteState = {
        betAmountPerChip: 10,
        bets: {},
        totalBet: 0,
        gamePhase: 'betting',
        statusMessage: 'Place your bets!',
        winningNumber: null
    };

    function placeRouletteBet(betType) {
        if (rouletteState.gamePhase !== 'betting') return;
        rouletteState.bets[betType] = (rouletteState.bets[betType] || 0) + 1;
        recalculateTotalRouletteBet();
        updateRouletteUI();
    }

    function clearRouletteBets() {
        if (rouletteState.gamePhase !== 'betting') return;
        rouletteState.bets = {};
        rouletteState.totalBet = 0;
        updateRouletteUI();
    }

    function recalculateTotalRouletteBet() {
        let totalChips = 0;
        for (const betType in rouletteState.bets) {
            totalChips += rouletteState.bets[betType];
        }
        rouletteState.totalBet = totalChips * rouletteState.betAmountPerChip;
    }

    async function spinRouletteWheel() {
        const state = rouletteState;
        if (state.gamePhase !== 'betting' || state.totalBet === 0) return;

        if (player.gold < state.totalBet) {
            state.statusMessage = "Not enough gold for this bet.";
            updateRouletteUI();
            return;
        }

        player.gold -= state.totalBet;
        player.lastCasinoBet = state.betAmountPerChip;
        state.gamePhase = 'spinning';
        state.statusMessage = 'No more bets! Spinning...';
        updateStatsView();
        updateRouletteUI();

        const spinDuration = 3000;
        const stepMs = 100;
        let elapsed = 0;

        const spinTimer = setInterval(() => {
            elapsed += stepMs;

            if (lastSpinCellId) {
                document.getElementById(lastSpinCellId)?.classList.remove('spin-active');
            }

            const randomNum = Math.floor(Math.random() * 37);
            const newCellId = `roulette-cell-${randomNum}`;
            const newCell = document.getElementById(newCellId);
            if (newCell) {
                newCell.classList.add('spin-active');
                lastSpinCellId = newCellId;
            }

            updateRouletteUI(true, randomNum);

            if (elapsed >= spinDuration) {
                clearInterval(spinTimer);
                if (lastSpinCellId) {
                    document.getElementById(lastSpinCellId)?.classList.remove('spin-active');
                    lastSpinCellId = null;
                }
                const winningNumber = Math.floor(Math.random() * 37);
                state.winningNumber = winningNumber;
                determineRouletteWinner(winningNumber);
            }
        }, stepMs);
    }

    function determineRouletteWinner(number) {
        const state = rouletteState;
        const numInfo = ROULETTE_NUMBERS[number];

        document.getElementById(`roulette-cell-${number}`)?.classList.add('winner');
        if (number > 0) {
            document.getElementById(`roulette-cell-${numInfo.color}`)?.classList.add('winner');
            document.getElementById(`roulette-cell-${numInfo.isOdd ? 'odd' : 'even'}`)?.classList.add('winner');
            document.getElementById(`roulette-cell-${numInfo.range}`)?.classList.add('winner');
            if (numInfo.dozen === 1) document.getElementById('roulette-cell-1st12')?.classList.add('winner');
            else if (numInfo.dozen === 2) document.getElementById('roulette-cell-2nd12')?.classList.add('winner');
            else if (numInfo.dozen === 3) document.getElementById('roulette-cell-3rd12')?.classList.add('winner');
            document.getElementById(`roulette-cell-col${numInfo.column}`)?.classList.add('winner');
        }

        let totalWinnings = 0;
        let totalBetReturn = 0;

        for (const betType in state.bets) {
            const chipCount = state.bets[betType];
            if (!chipCount) continue;

            const betAmount = chipCount * state.betAmountPerChip;
            let isWin = false;

            if (betType.startsWith('straight_')) {
                isWin = parseInt(betType.split('_')[1], 10) === number;
            } else if (number > 0) {
                switch (betType) {
                    case 'red':   isWin = numInfo.color === 'red'; break;
                    case 'black': isWin = numInfo.color === 'black'; break;
                    case 'even':  isWin = !numInfo.isOdd; break;
                    case 'odd':   isWin = numInfo.isOdd; break;
                    case 'low':   isWin = numInfo.range === 'low'; break;
                    case 'high':  isWin = numInfo.range === 'high'; break;
                    case '1st12': isWin = numInfo.dozen === 1; break;
                    case '2nd12': isWin = numInfo.dozen === 2; break;
                    case '3rd12': isWin = numInfo.dozen === 3; break;
                    case 'col1':  isWin = numInfo.column === 1; break;
                    case 'col2':  isWin = numInfo.column === 2; break;
                    case 'col3':  isWin = numInfo.column === 3; break;
                }
            }

            if (isWin) {
                const payoutType = betType.startsWith('straight_') ? 'straight' : betType;
                totalWinnings += betAmount * ROULETTE_PAYOUTS[payoutType];
                totalBetReturn += betAmount;
            }
        }

        const totalReturn = totalWinnings + totalBetReturn;
        const netGain = totalReturn - state.totalBet;

        if (totalReturn > 0) {
            player.gold += totalReturn;
            state.statusMessage = `Winner! Number is ${number}. You win ${netGain} G!`;
            addToLog(`The Spinner lands on ${number}! You won ${netGain} G.`, 'text-green-400');
        } else {
            state.statusMessage = `The Spinner lands on ${number}. You lost ${state.totalBet} G.`;
        }

        state.gamePhase = 'results';
        updateRouletteUI();
        updateStatsView();
    }

    // =============================================================================
    // SECTION 7: ROGUELIKE BLACKJACK ("LE TRICHEUR")
    // =============================================================================

    /**
     * Resets all per-run roguelike fields cleanly while preserving meta-progression
     * (`highestAnteCleared`).
     */
    function resetRoguelikeRunState(state) {
        state.runActive = false;
        state.gamePhase = 'buy_in';
        state.currentAnteIndex = 0;
        state.currentVingtUnIndex = 0;
        state.currentCrookards = 0;
        state.passiveModifiers = [];
        state.consumables = [];
        state.patronSkills = [];
        state.deckAbilities = {};
        state.cardEnhancements = {};
        state.cardPairs = [];
        state.purchasedArcana = [];
        state.shopStock = [];
        state.shopLockedSlots = [];
        state.shopLockCost = 2;
        state.masterDeckList = [];
        state.deck = [];
        state.discardPile = [];
        state.playerHand = [];
        state.dealerHand = [];
        state.sharedPool = [];
        state.conjurePackDisplay = { packKey: null, cards: [], chosenIndices: [] };
        state.arcanaPackDisplay = null;
        state.activeArcanaKey = null;
        state.arcanaSelection = null;
        state.escapeRopeUsed = false;
        state.riskyDealActive = false;
        state.liquidLuckActive = false;
        state.spectralHandActive = false;
        state.doubleOrNothingActive = false;
        state.initialVingtUnHands = 0;
        state.runUpgrades = {
            passiveSlots: 5,
            consumableSlots: 2,
            handSize: 5,
            baseShopRerollCost: 2,
            bonusHandsPerVingtUn: 0,
            bonusRerollsPerVingtUn: 0,
            baseMultiplier: 0,
            rerollsToHands: false,
            cheaperLocks: false
        };
        state.shopRerollCost = state.runUpgrades.baseShopRerollCost;
    }

    function startRoguelikeRun(buyInAmount, deckKey = 'base_deck') {
        const state = player.roguelikeBlackjackState;
        const isResuming = state.runActive === false && (state.currentAnteIndex > 0 || state.currentVingtUnIndex > 0);

        if (isResuming) {
            state.runActive = true;
            state.gamePhase = 'shop';
            state.statusMessage = 'Resuming run. Welcome back to the shop.';
            state.shopRerollCost = state.runUpgrades.baseShopRerollCost || 2;

            if (!state.shopStock || state.shopStock.length === 0) {
                state.shopStock = generateRoguelikeShopStock();
            }

            addToLog(`You resume your run at Ante ${state.currentAnteIndex + 1} for free.`, 'text-yellow-300');
            updateStatsView();
            renderRoguelikeShop();
            return;
        }

        if (!buyInAmount || buyInAmount < 100 || isNaN(buyInAmount)) {
            addToLog("Buy-in must be at least 100G.", "text-red-400");
            return;
        }
        if (player.gold < buyInAmount) {
            addToLog(`You need ${buyInAmount}G to start a new run.`, 'text-red-400');
            return;
        }

        player.gold -= buyInAmount;

        resetRoguelikeRunState(state);
        state.buyIn = buyInAmount;
        state.deckKey = deckKey;
        state.runActive = true;

        const newDeck = createDeck(deckKey);
        shuffleDeck(newDeck);
        newDeck.forEach((card, index) => { card.uniqueId = `card_${index}`; });
        state.masterDeckList = newDeck;

        state.gamePhase = 'starting_run';
        state.statusMessage = 'The run begins. Prepare for the first Vingt-un.';

        addToLog(`You pay the ${buyInAmount}G buy-in. A new run begins.`, 'text-yellow-300');
        updateStatsView();
        startVingtUn();
    }

    function startVingtUn() {
        const state = player.roguelikeBlackjackState;
        state.shopStock = [];
        state.shopLockedSlots = [];

        if (state.currentAnteIndex >= ANTE_STRUCTURE.length) {
            roguelikeWinRun();
            return;
        }

        const ante = ANTE_STRUCTURE[state.currentAnteIndex];
        const vingtUn = ante.vingtUns[state.currentVingtUnIndex];

        if (!vingtUn) {
            console.error(`Invalid Vingt-un index: ${state.currentVingtUnIndex} for Ante: ${state.currentAnteIndex}`);
            roguelikeLoseRun('quit');
            return;
        }

        // Build draw pile from masterDeckList (preserving conjured cards & Arcana enhancements)
        state.deck = [...state.masterDeckList];
        shuffleDeck(state.deck);
        state.discardPile = [];
        state.playerHand = [];
        state.dealerHand = [];
        state.sharedPool = [];

        addToLog("A fresh deck is shuffled for this Vingt-un.", "text-gray-400");

        state.shopRerollCost = state.runUpgrades.baseShopRerollCost || 2;

        let baseHands = vingtUn.hands + (state.runUpgrades.bonusHandsPerVingtUn || 0);
        let baseRerolls = vingtUn.rerolls + (state.runUpgrades.bonusRerollsPerVingtUn || 0);

        if (state.currentVingtUnIndex === 0 && state.passiveModifiers.includes('ante_starter_pack')) {
            baseHands++;
            baseRerolls++;
            addToLog("'Starter Pack' grants +1 Hand and +1 Reroll for this Ante!", "text-green-300");
        }

        if (state.passiveModifiers.includes('iron_will')) {
            baseHands += 2;
        }

        if (state.runUpgrades.rerollsToHands) {
            baseHands += baseRerolls;
            baseRerolls = 0;
            addToLog("'Desperate Measures' converts all your rerolls into extra hands!", "text-yellow-300");
        }

        if (state.passiveModifiers.includes('glass_cannon')) {
            baseHands = Math.max(1, Math.floor(baseHands / 2));
            addToLog("'Glass Cannon' halves your hands!", "text-red-400");
        }

        if (hasPatronSkill(state, 'Perfect Start')) {
            baseHands++;
            addToLog("Your 'Perfect Start' grants you 1 extra hand for this Vingt-un!", 'text-green-300');
        }

        if (hasPatronSkill(state, 'Mulligan') && !state.runUpgrades.rerollsToHands) {
            baseRerolls++;
            addToLog("Your 'Mulligan' grants you 1 extra reroll for this Vingt-un!", 'text-green-300');
        }

        state.gamePhase = 'playing';
        state.currentHandsLeft = baseHands;
        state.initialVingtUnHands = baseHands;
        state.currentRerollsLeft = baseRerolls;
        state.currentChips = 0;
        state.lastScore = 0;
        state.vingtUnBustSafety = hasPatronSkill(state, 'Minor Miscalculation');

        addToLog(`--- Ante ${state.currentAnteIndex + 1}: ${ante.anteName} ---`, 'text-yellow-300 font-bold');
        addToLog(`Starting: ${vingtUn.name}. Target: ${vingtUn.chipsToWin} Chips in ${state.currentHandsLeft} Hands.`, 'text-yellow-300');

        startNextHand();
    }

    function startNextHand() {
        const state = player.roguelikeBlackjackState;

        state.discardPile.push(...state.playerHand, ...state.dealerHand, ...state.sharedPool);
        state.playerHand = [];
        state.dealerHand = [];
        state.sharedPool = [];

        if (state.deck.length < 20) {
            addToLog("Shuffling the discard pile back into the deck.", "text-gray-400");
            state.deck.push(...state.discardPile);
            state.discardPile = [];
            shuffleDeck(state.deck);
        }

        state.playerHand = [state.deck.pop(), state.deck.pop()];
        state.dealerHand = [state.deck.pop(), state.deck.pop()];
        dealRoguelikePool();

        state.gamePhase = 'player_draft';
        state.statusMessage = 'Your turn. Draft a card or Stand.';
        state.lastScore = 0;

        renderRoguelikeGame();
    }

    function dealRoguelikePool() {
        const state = player.roguelikeBlackjackState;
        const cardsToDeal = 6 + (hasPatronSkill(state, 'The Sixth Card') ? 1 : 0);

        // Reshuffle discardPile instead of overwriting deck with a blank base deck
        if (state.deck.length < cardsToDeal) {
            if (state.discardPile.length > 0) {
                state.deck.push(...state.discardPile);
                state.discardPile = [];
                shuffleDeck(state.deck);
            } else {
                const fresh = createDeck(state.deckKey);
                shuffleDeck(fresh);
                state.deck.push(...fresh);
            }
        }

        for (let i = 0; i < cardsToDeal && state.deck.length > 0; i++) {
            state.sharedPool.push(state.deck.pop());
        }
    }

    function roguelikePlayerDraft(poolCardIndex, consumableKey = null) {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'player_draft') return;

        state.gamePhase = 'dealer_draft';

        if (consumableKey) {
            const item = BJ_CONSUMABLES[consumableKey];
            if (!item) {
                state.gamePhase = 'player_draft';
                return;
            }
            const result = item.use(state);
            addToLog(result.message, result.success ? 'text-green-300' : 'text-red-400');

            const idx = state.consumables.indexOf(consumableKey);
            if (idx > -1) state.consumables.splice(idx, 1);

            // Escape Rope: cash out previous Ante using buyIn * payoutRatio
            if (state.escapeRopeUsed) {
                const prevAnteIndex = state.currentAnteIndex - 1;
                const goldReward = prevAnteIndex >= 0
                    ? state.buyIn * ANTE_STRUCTURE[prevAnteIndex].payoutRatio
                    : 0;
                player.gold += goldReward;
                addToLog(`You use the Escape Rope! You cash out ${goldReward}G and your run ends.`, 'text-yellow-300');

                resetRoguelikeRunState(state);
                updateStatsView();
                renderArcaneCasino();
                return;
            }

            if (state.riskyDealActive) {
                state.riskyDealActive = false;
                renderRoguelikeGame();
                setTimeout(() => roguelikeDealerDraft(false), 1200);
                return;
            }
        } else {
            if (poolCardIndex === null || !state.sharedPool[poolCardIndex]) {
                state.gamePhase = 'player_draft';
                return;
            }
            const [draftedCard] = state.sharedPool.splice(poolCardIndex, 1);
            state.playerHand.push(draftedCard);
            state.statusMessage = 'You drafted a card. Dealer is thinking...';
        }

        const playerValue = calculateHandValue(state.playerHand);
        const hasPriestess = state.playerHand.some(c => c.ability === 'priestess');
        const maxHandSize = state.runUpgrades.handSize + (hasPatronSkill(state, 'Jester Gambit') ? 1 : 0);
        const isHandFull = state.playerHand.length >= maxHandSize;

        // 1. Check Bust FIRST (fixes bug where Spectral Hand accidentally prevented busting)
        if (playerValue > 21) {
            if (hasPriestess) {
                state.statusMessage = "The High Priestess intercedes! You automatically Stand.";
                addToLog(state.statusMessage, 'text-yellow-300');
                renderRoguelikeGame();
                setTimeout(() => roguelikePlayerStand(), 1000);
                return;
            }

            if (state.vingtUnBustSafety) {
                state.vingtUnBustSafety = false;
                state.statusMessage = "Minor Miscalculation! Your bust is forgiven, but your turn ends.";
                addToLog(state.statusMessage, 'text-yellow-300');
                state.gamePhase = 'dealer_final_draft';
                renderRoguelikeGame();
                setTimeout(() => roguelikeDealerDraft(true), 1200);
                return;
            }

            const secondGuessIndex = state.consumables.indexOf('second_guess');
            if (secondGuessIndex > -1) {
                state.playerHand.pop();
                state.consumables.splice(secondGuessIndex, 1);
                state.statusMessage = "Fate's Erasure saved you! Your turn.";
                addToLog(state.statusMessage, 'text-yellow-300');
                state.gamePhase = 'player_draft';
                renderRoguelikeGame();
                return;
            }

            state.statusMessage = 'Bust! You lose this hand.';
            state.gamePhase = 'bust';
            state.lastScore = 0;
            renderRoguelikeGame();
            setTimeout(() => roguelikeDetermineWinner('lose'), 1200);
            return;
        }

        // 2. Auto-Stand on 21
        if (playerValue === 21) {
            state.statusMessage = '21! You automatically Stand.';
            renderRoguelikeGame();
            setTimeout(() => roguelikePlayerStand(), 1000);
            return;
        }

        // 3. Hand Size Limit (bypassed if Spectral Hand is active)
        if (isHandFull) {
            if (state.spectralHandActive) {
                state.spectralHandActive = false;
                addToLog("Spectral Hand lets you ignore the hand size limit!", "text-purple-300");
            } else {
                state.statusMessage = 'Max Hand Size! You automatically Stand.';
                renderRoguelikeGame();
                setTimeout(() => roguelikePlayerStand(), 1000);
                return;
            }
        }

        if (state.sharedPool.length === 0) {
            addToLog("The pool is empty! Dealing new cards...", "text-gray-400");
            dealRoguelikePool();
        }

        renderRoguelikeGame();
        setTimeout(() => roguelikeDealerDraft(false), 1200);
    }

    async function roguelikePlayerStand() {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'player_draft' && state.gamePhase !== 'dealer_draft') return;

        state.gamePhase = 'dealer_final_draft';
        state.statusMessage = 'You stand. Dealer takes one final action...';
        renderRoguelikeGame();

        await roguelikeDealerDraft(true);
    }

    function roguelikePlayerRerollPool() {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'player_draft' || state.currentRerollsLeft <= 0 || state.runUpgrades.rerollsToHands) {
            return;
        }

        state.currentRerollsLeft--;
        state.gamePhase = 'dealer_draft';
        addToLog("You use a reroll! The pool is discarded.", "text-yellow-300");

        state.discardPile.push(...state.sharedPool);
        state.sharedPool = [];
        dealRoguelikePool();

        addToLog("A new pool is dealt. The dealer drafts first!", "text-red-400");
        renderRoguelikeGame();
        setTimeout(() => roguelikeDealerDraft(false), 1200);
    }

    async function roguelikeDealerDraft(isFinalTurn = false) {
        const state = player.roguelikeBlackjackState;

        let bestCardIndex = -1;
        let bestCardFinalScore = -Infinity;
        let action = 'stand';

        const currentRawScore = calculateHandValue(state.dealerHand);
        const currentFinalScore = calculateFinalShowdownScore(state.dealerHand);
        const playerVisibleCard = state.playerHand[0];

        for (let i = 0; i < state.sharedPool.length; i++) {
            const card = state.sharedPool[i];
            const newHand = [...state.dealerHand, card];
            const newRawValue = calculateHandValue(newHand);
            const newPokerBonus = getPokerHandBonus(newHand);

            let cardScore = 0;
            if (newRawValue > 21) cardScore = -100;
            else if (newRawValue === 21) cardScore = 50;
            else if (newRawValue >= 17) cardScore = 20 + newRawValue;
            else cardScore = newRawValue;

            cardScore += newPokerBonus;

            // Hate-draft if the card completes 21 with the player's visible card
            if (playerVisibleCard && playerVisibleCard.weight + card.weight === 21) {
                cardScore += 25;
            }

            if (cardScore > bestCardFinalScore) {
                bestCardFinalScore = cardScore;
                bestCardIndex = i;
            }
        }

        if (isFinalTurn) {
            action = (currentRawScore < 17 && bestCardFinalScore > -100) ? 'draft' : 'stand';
        } else if (currentRawScore < 17 || bestCardFinalScore > (currentFinalScore + 5)) {
            action = 'draft';
        }

        if (action === 'draft' && bestCardIndex > -1) {
            const [draftedCard] = state.sharedPool.splice(bestCardIndex, 1);
            state.dealerHand.push(draftedCard);
            state.statusMessage = 'Dealer drafts a card.';

            const dealerValue = calculateHandValue(state.dealerHand);
            const dealerHasPriestess = state.dealerHand.some(c => c.ability === 'priestess');

            if (dealerValue > 21) {
                if (dealerHasPriestess) {
                    state.statusMessage = 'The High Priestess shields the Dealer from busting! Showdown.';
                    renderRoguelikeGame();
                    setTimeout(() => roguelikeDetermineWinner('showdown'), 1200);
                    return;
                }
                state.statusMessage = 'Dealer busts!';
                renderRoguelikeGame();
                setTimeout(() => roguelikeDetermineWinner('win'), 1200);
                return;
            }
            if (dealerValue === 21 || state.dealerHand.length >= state.runUpgrades.handSize) {
                state.statusMessage = 'Dealer stands at maximum! Showdown.';
                renderRoguelikeGame();
                setTimeout(() => roguelikeDetermineWinner('showdown'), 1200);
                return;
            }
        } else {
            state.statusMessage = 'Dealer stands.';
        }

        renderRoguelikeGame();
        await new Promise(resolve => setTimeout(resolve, 900));

        if (isFinalTurn) {
            setTimeout(() => roguelikeDetermineWinner('showdown'), 500);
        } else {
            if (state.sharedPool.length === 0) {
                addToLog("The pool is empty! Dealing new cards...", "text-gray-400");
                dealRoguelikePool();
            }
            state.gamePhase = 'player_draft';
            state.statusMessage = 'Your turn. Draft a card or Stand.';
            renderRoguelikeGame();
        }
    }

    function roguelikeDetermineWinner(result) {
        const state = player.roguelikeBlackjackState;
        state.gamePhase = 'hand_results';

        let win = false;
        let push = false;

        state.playerFinalEval = evaluateRoguelikeHand(state.playerHand);
        state.dealerFinalEval = evaluateRoguelikeHand(state.dealerHand);

        const playerRaw = calculateHandValue(state.playerHand);
        const dealerRaw = calculateHandValue(state.dealerHand);
        state.playerFinalEval.rawValue = playerRaw;
        state.dealerFinalEval.rawValue = dealerRaw;

        if (result === 'win') {
            win = true;
        } else if (result === 'showdown') {
            const playerScore = calculateFinalShowdownScore(state.playerHand, state.playerFinalEval);
            const dealerScore = calculateFinalShowdownScore(state.dealerHand, state.dealerFinalEval);

            const maxHandSize = state.runUpgrades.handSize + (hasPatronSkill(state, 'Jester Gambit') ? 1 : 0);
            const isSixCardCharlie = hasPatronSkill(state, 'Jester Gambit') && state.playerHand.length >= maxHandSize && playerRaw <= 21;
            const playerHasJoker = state.playerHand.some(c => c.value === 'Joker' || c.ability === 'devil');
            const dealerHasJoker = state.dealerHand.some(c => c.value === 'Joker' || c.ability === 'devil');

            if (isSixCardCharlie) {
                win = true;
                addToLog("6-Card Charlie! Jester Gambit guarantees victory!", "text-yellow-300");
            } else if (playerHasJoker && !dealerHasJoker && playerRaw <= 21) {
                win = true;
                addToLog("Your Joker secures the win!", "text-yellow-300");
            } else if (!playerHasJoker && dealerHasJoker && dealerRaw <= 21) {
                win = false;
                addToLog("The Dealer's Joker beats your hand!", "text-red-400");
            } else if (playerScore > dealerScore) {
                win = true;
            } else if (playerScore === dealerScore) {
                push = true;
            }

            state.statusMessage = win
                ? `You win! (${playerScore} vs ${dealerScore})`
                : (push ? `Push! (${playerScore} vs ${dealerScore})` : `You lost. (${playerScore} vs ${dealerScore})`);
        } else {
            state.statusMessage = 'You lost the hand. (Bust)';
        }

        const scoreComponents = getRoguelikeScoreComponents(true);
        let score = 0;

        if (win) {
            score = scoreComponents.finalScore;
            if (state.doubleOrNothingActive) {
                score *= 2;
                addToLog("Double or Nothing! Your score is doubled!", "text-green-300 font-bold");
            }
            state.lastScore = score;
            state.currentChips += score;
            state.statusMessage += ` Scored ${score} Chips!`;
            addToLog(state.statusMessage, 'text-green-300');
        } else if (push) {
            score = state.doubleOrNothingActive ? 0 : Math.floor(scoreComponents.finalScore / 2);
            if (state.doubleOrNothingActive) {
                addToLog("Double or Nothing! A push counts as a loss. Score is 0.", "text-red-400");
            }
            state.lastScore = score;
            state.currentChips += score;
            state.statusMessage += ` Scored ${score} Chips!`;
            addToLog(state.statusMessage, 'text-yellow-300');
        } else {
            score = (!state.doubleOrNothingActive && state.passiveModifiers.includes('pity_points'))
                ? Math.floor(scoreComponents.finalScore / 2)
                : 0;
            if (state.doubleOrNothingActive) {
                addToLog("Double or Nothing! You lost. Score is 0.", "text-red-400");
            }
            state.lastScore = score;
            if (score > 0) {
                state.currentChips += score;
                state.statusMessage += ` But you get ${score} pity Chips!`;
                addToLog(state.statusMessage, 'text-yellow-300');
            } else {
                addToLog(state.statusMessage, 'text-red-400');
            }
        }

        // Arcana X (Wheel of Fortune): 10% break chance on winning hands
        if (win) {
            state.playerHand
                .filter(c => c.ability === 'wheel')
                .forEach(card => {
                    if (Math.random() < 0.10) {
                        addToLog(`The Wheel turns... your ${card.abilityName} ${card.value}${card.suit} has been destroyed!`, 'text-red-500');
                        const masterIndex = state.masterDeckList.findIndex(c => c.uniqueId === card.uniqueId);
                        if (masterIndex > -1) state.masterDeckList.splice(masterIndex, 1);
                        delete state.cardEnhancements[card.uniqueId];
                    }
                });
        }

        // Clear one-hand consumable flags
        state.liquidLuckActive = false;
        state.spectralHandActive = false;
        state.doubleOrNothingActive = false;
        state.currentHandsLeft--;

        renderRoguelikeResultsUI();
    }

    // =============================================================================
    // SECTION 7B: ROGUELIKE HAND EVALUATION & SCORING
    // =============================================================================

    /**
     * Evaluates a roguelike hand of any size (2–6+ cards) for Poker patterns,
     * suit uniformity, and Arcana/Polychrome interactions.
     */
    function evaluateRoguelikeHand(hand) {
        const state = player.roguelikeBlackjackState;
        const ranks = hand.map(c => getPokerCardRank(c.value)).sort((a, b) => a - b);

        // Check if all cards share at least one concrete suit (respecting Polychrome & World)
        const hasNoJokersOrRocks = hand.length > 0 && hand.every(c => !c.suit.startsWith('JOKER') && c.suit !== 'Special' && c.ability !== 'tower_rock');
        const isMonochrome = hand.length >= 2 && hasNoJokersOrRocks && CARD_SUITS.some(suit =>
            hand.every(c => _cardMatchesSuit(c, suit, state))
        );

        let isStraight = false;
        let isFlush = false;
        let isStraightFlush = false;
        let isRoyalFlush = false;

        if (hand.length === 5) {
            isFlush = isMonochrome;
            const isAceLowStraight = ranks.join(',') === '2,3,4,5,14';
            const isStandardStraight = ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1);
            isStraight = isAceLowStraight || isStandardStraight;
            isStraightFlush = isStraight && isFlush;
            if (isStraightFlush && ranks.join(',') === '10,11,12,13,14') {
                isRoyalFlush = true;
            }
        }

        const counts = {};
        let aceCount = 0;
        let initialValue = 0;
        let faceCardCount = 0;
        let nonFaceCardCount = 0;
        let jokerCount = 0;

        hand.forEach(card => {
            counts[card.value] = (counts[card.value] || 0) + 1;
            initialValue += card.weight || 0;
            if (card.value === 'A') aceCount++;

            let isFace = ['J', 'Q', 'K'].includes(card.value);
            let isNonFace = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'].includes(card.value);

            if (state.deckAbilities?.suitRoyals && card.suit === state.deckAbilities.suitRoyals) {
                isFace = true;
            }
            if (card.ability === 'justice') {
                isFace = true;
                isNonFace = true;
            }
            if (card.ability === 'devil' || card.value === 'Joker') {
                jokerCount++;
            }

            if (isFace) faceCardCount++;
            if (isNonFace) nonFaceCardCount++;
        });

        let pairs = 0;
        let isThreeOfAKind = false;
        let isFourOfAKind = false;

        for (const value in counts) {
            if (counts[value] >= 4) isFourOfAKind = true;
            else if (counts[value] === 3) isThreeOfAKind = true;
            else if (counts[value] === 2) pairs++;
        }

        const isFullHouse = isThreeOfAKind && pairs >= 1;

        // "Team of Ace": at least one Ace counted as 11 and at least one counted as 1
        let acesDevalued = 0;
        let tempValue = initialValue;
        let acesAt11 = aceCount;
        while (tempValue > 21 && acesAt11 > 0) {
            tempValue -= 10;
            acesAt11--;
            acesDevalued++;
        }
        const isTeamOfAce = acesAt11 > 0 && acesDevalued > 0;

        let handName = 'High Card';
        if (isRoyalFlush) handName = 'Royal Flush';
        else if (isStraightFlush) handName = 'Straight Flush';
        else if (isFourOfAKind) handName = 'Four of a Kind';
        else if (isFullHouse) handName = 'Full House';
        else if (isFlush) handName = 'Flush';
        else if (isStraight) handName = 'Straight';
        else if (isThreeOfAKind) handName = 'Three of a Kind';
        else if (pairs === 2) handName = 'Two Pair';
        else if (pairs === 1) handName = 'One Pair';

        // Fixed: now returns isFlush, isStraight, and isFullHouse for passives & bonuses
        return {
            pairs,
            isTwoPair: pairs === 2,
            isThreeOfAKind,
            isFourOfAKind,
            isFullHouse,
            isFlush,
            isStraight,
            isStraightFlush,
            isRoyalFlush,
            isTeamOfAce,
            isMonochrome,
            handName,
            faceCardCount,
            nonFaceCardCount,
            jokerCount
        };
    }

    function getPokerHandBonus(hand, pokerRank = null) {
        const rank = pokerRank || evaluateRoguelikeHand(hand);
        let bonus = 0;

        if (rank.isRoyalFlush) bonus = 40;
        else if (rank.isStraightFlush) bonus = 30;
        else if (rank.isFourOfAKind) bonus = 20;
        else if (rank.isFullHouse) bonus = 12;
        else if (rank.isStraight) bonus = 8;
        else if (rank.isThreeOfAKind) bonus = 6;
        else if (rank.isTwoPair) bonus = 4;
        else if (rank.pairs === 1) bonus = 2;
        else if (rank.isMonochrome) {
            if (hand.length >= 5) bonus = 10;
            else if (hand.length === 4) bonus = 5;
            else if (hand.length === 3) bonus = 3;
            else if (hand.length === 2) bonus = 1;
        }

        if (bonus > 0 && hasPatronSkill(player.roguelikeBlackjackState, 'High Roller Intuition')) {
            bonus *= 2;
        }

        return bonus;
    }

    function calculateFinalShowdownScore(hand, pokerRank = null) {
        const rawValue = calculateHandValue(hand);
        if (rawValue > 21) return 0;
        return rawValue + getPokerHandBonus(hand, pokerRank);
    }

    /**
     * Computes `{ base, mult, finalScore }` for the player's current hand.
     * @param {boolean} verbose - When true (final scoring), emits Lovers/Moon logs.
     */
    function getRoguelikeScoreComponents(verbose = false) {
        const state = player.roguelikeBlackjackState;
        const hand = state.playerHand;
        const score = calculateHandValue(hand);

        const maxHandSize = state.runUpgrades.handSize + (hasPatronSkill(state, 'Jester Gambit') ? 1 : 0);
        const isBlackjack = hand.length === 2 && score === 21;
        const is5Card = (hand.length >= maxHandSize && score <= 21) || (state.spectralHandActive && score <= 21);

        let baseChips = 0;
        if (isBlackjack) baseChips = 25;
        else if (is5Card) baseChips = 30;
        else baseChips = (state.gamePhase === 'bust') ? 0 : score;

        const pokerRank = evaluateRoguelikeHand(hand);
        let pokerBonus = getPokerHandBonus(hand, pokerRank);
        if (state.deckAbilities?.doublePoker) pokerBonus *= 2;
        baseChips += pokerBonus;

        let totalMultiplier = 1 + (state.runUpgrades.baseMultiplier || 0);

        // Patron Skill: Growing Confidence (MultPerAnte) — now wired up
        if (hasPatronSkill(state, 'MultPerAnte')) {
            totalMultiplier += state.currentAnteIndex;
        }

        // Patron Skill: Ace in the Hole
        if (hasPatronSkill(state, 'Ace in the Hole') && hand.some(c => c.value === 'A')) {
            baseChips += 50;
        }

        // Patron Skill: Golden Hand (first hand of each Vingt-un)
        if (_getHandsPlayedInVingtUn(state) === 0 && hasPatronSkill(state, 'Golden Hand')) {
            baseChips += 100;
        }

        // Helper to apply a single card's on-play Arcana enhancement
        const applyCardAbility = (card) => {
            if (!card?.ability) return;
            switch (card.ability) {
                case 'strength':   baseChips += 50; break;
                case 'emperor':    baseChips += 10; break;
                case 'hierophant': baseChips += (card.weight || 0); break;
                case 'tower_rock': baseChips += 20; break;
                case 'star':       totalMultiplier += 4; break;
                case 'sun':        totalMultiplier *= 2; break;
                case 'wheel':      totalMultiplier += 10; break;
                case 'chariot':    baseChips += (state.currentHandsLeft * 5); break; // Synced to +5/hand
                case 'hermit': {
                    const suitCount = hand.filter(c => c.suit === card.suit).length;
                    if (suitCount === 1) totalMultiplier += 15;
                    break;
                }
                case 'judgement':
                    if (pokerBonus > 0) totalMultiplier += 8;
                    break;
                case 'hanged_man':
                    totalMultiplier += state.sharedPool.length;
                    break;
            }
        };

        hand.forEach(applyCardAbility);

        // Arcana VI: The Lovers
        if (state.cardPairs?.length > 0) {
            const handIds = new Set(hand.map(c => c.uniqueId));
            state.cardPairs.forEach(pair => {
                if (handIds.has(pair[0]) && handIds.has(pair[1])) {
                    baseChips += 100;
                    totalMultiplier += 10;
                    if (verbose) addToLog("The Lovers are united! +100 Chips, +10 Mult!", "text-purple-300");
                }
            });
        }

        // Arcana XVIII: The Moon (re-triggers enhanced cards when Moon remains in Shared Pool)
        const moonInPool = state.sharedPool.some(c => c.ability === 'moon');
        const moonInHand = hand.find(c => c.ability === 'moon');
        if (moonInPool || moonInHand) {
            hand.forEach(card => {
                if (moonInHand && card.uniqueId === moonInHand.uniqueId) return;
                applyCardAbility(card);
            });
        }

        // Passive Modifiers
        state.passiveModifiers.forEach((modKey, index) => {
            const mod = BJ_PASSIVE_MODIFIERS[modKey];
            if (!mod?.check || !mod?.logic) return;

            const canTrigger = state.liquidLuckActive
                ? true
                : mod.check(hand, score, is5Card, isBlackjack, pokerRank, state, index);

            if (canTrigger) {
                const result = mod.logic(totalMultiplier, baseChips, hand, score, is5Card, isBlackjack, pokerRank, state, index);
                if (typeof result === 'number') {
                    totalMultiplier = result;
                } else if (result && typeof result === 'object') {
                    baseChips = result.base;
                    totalMultiplier = result.mult;
                }
            }
        });

        // Patron Skill: Arcane Overcharge
        if (hasPatronSkill(state, 'Arcane Overcharge')) {
            totalMultiplier *= 2;
            baseChips = Math.floor(baseChips / 2);
        }

        const finalBase = Math.max(0, Math.floor(baseChips));
        const finalMult = Math.max(1, Math.floor(totalMultiplier));
        return { base: finalBase, mult: finalMult, finalScore: finalBase * finalMult };
    }

    function calculateRoguelikeScore() {
        return getRoguelikeScoreComponents(false).finalScore;
    }

    // =============================================================================
    // SECTION 7C: PROGRESSION, CASH-OUT & PATRON REWARDS
    // =============================================================================

    function completeVingtUn() {
        const state = player.roguelikeBlackjackState;
        addToLog("Vingt-un complete! Autosaving run progress...", "text-gray-400");
        saveGame(false, true);

        const ante = ANTE_STRUCTURE[state.currentAnteIndex];
        const vingtUn = ante.vingtUns[state.currentVingtUnIndex];

        addToLog(`Vingt-un Complete: ${vingtUn.name}!`, 'text-green-400 font-bold');

        const baseWin = state.currentVingtUnIndex === 0 ? 3 : (state.currentVingtUnIndex === 1 ? 5 : 10);
        const handsBonus = Math.max(0, state.currentHandsLeft);
        const rerollBonus = Math.max(0, state.currentRerollsLeft);
        let milestoneBonus = 0;

        if (state.currentChips >= vingtUn.chipsToWin * 2) {
            milestoneBonus = 5;
            addToLog(`Flawless! You more than doubled the target score! (+${milestoneBonus} Crookards)`, 'text-yellow-300');
        } else if (state.currentChips >= vingtUn.chipsToWin * 1.5) {
            milestoneBonus = 2;
            addToLog(`Great! You exceeded the target by 50%! (+${milestoneBonus} Crookards)`, 'text-yellow-300');
        }

        const totalEarned = baseWin + handsBonus + rerollBonus + milestoneBonus;
        state.currentCrookards += totalEarned;

        addToLog(`Base Win: +${baseWin} Crookards`, 'text-green-300');
        if (handsBonus > 0) addToLog(`Hands Left: +${handsBonus} Crookards`, 'text-green-300');
        if (rerollBonus > 0) addToLog(`Rerolls Left: +${rerollBonus} Crookards`, 'text-green-300');
        addToLog(`You earned a total of ${totalEarned} Crookards!`, 'text-yellow-300 font-bold');

        if (state.currentVingtUnIndex < 2) {
            state.currentVingtUnIndex++;
            state.gamePhase = 'shop';
            state.shopStock = generateRoguelikeShopStock();
            renderRoguelikeShop();
        } else {
            completeAnte();
        }
    }

    function completeAnte() {
        const state = player.roguelikeBlackjackState;
        const ante = ANTE_STRUCTURE[state.currentAnteIndex];
        const vingtUn = ante.vingtUns[2];

        if (state.currentAnteIndex >= ANTE_STRUCTURE.length - 1) {
            roguelikeWinRun();
            return;
        }

        state.lastSkillPool = vingtUn.patronSkillPool;
        state.gamePhase = 'patron_skill_choice';
        renderPatronSkillChoice(vingtUn.patronSkillPool);
    }

    function awardPatronSkill(skillKey) {
        const state = player.roguelikeBlackjackState;
        if (skillKey && PATRON_SKILLS[skillKey] && !hasPatronSkill(state, skillKey)) {
            state.patronSkills.push(skillKey);
            addToLog(`You have acquired the Patron Skill: ${PATRON_SKILLS[skillKey].name}!`, 'text-green-400 font-bold');

            // Apply immediate Escalating Stakes bonus once on acquisition (future Antes increment in startNextAnte)
            if (skillKey === 'Escalating Stakes') {
                state.runUpgrades.baseMultiplier = (state.runUpgrades.baseMultiplier || 0) + 1;
                addToLog("'Escalating Stakes' immediately grants +1 permanent Base Multiplier!", 'text-green-300');
            }

            // Immediately inject Jokers into masterDeckList if Jokers Wild was chosen mid-run
            if (skillKey === 'Jokers Wild' && state.deckKey !== 'glass_deck') {
                state.masterDeckList.push(
                    { value: 'Joker', suit: 'JOKER_RED', weight: 12, id: 'joker_red', uniqueId: _makeCardUid('joker') },
                    { value: 'Joker', suit: 'JOKER_BLACK', weight: 12, id: 'joker_black', uniqueId: _makeCardUid('joker') }
                );
            }
        }

        state.currentVingtUnIndex++;
        state.gamePhase = 'shop';
        state.shopStock = generateRoguelikeShopStock();
        renderRoguelikeShop();
    }

    function skipPatronSkillChoice() {
        const state = player.roguelikeBlackjackState;
        addToLog("You decided to skip the Patron Skill.", "text-gray-400");
        state.currentVingtUnIndex++;
        state.gamePhase = 'shop';
        state.shopStock = generateRoguelikeShopStock();
        renderRoguelikeShop();
    }

    function startNextAnte() {
        const state = player.roguelikeBlackjackState;
        if (state.currentAnteIndex + 1 > (state.highestAnteCleared || 0)) {
            state.highestAnteCleared = state.currentAnteIndex + 1;
        }

        state.currentAnteIndex++;
        state.currentVingtUnIndex = 0;

        if (hasPatronSkill(state, 'Escalating Stakes')) {
            state.runUpgrades.baseMultiplier = (state.runUpgrades.baseMultiplier || 0) + 1;
            addToLog("'Escalating Stakes' grants you a permanent +1 Multiplier!", 'text-green-300');
        }

        startVingtUn();
    }

    function roguelikePauseRun() {
        addToLog("Run progress saved. You can resume from the Void Market later.", "text-gray-400");
        player.roguelikeBlackjackState.runActive = false;
        player.roguelikeBlackjackState.gamePhase = 'buy_in';
        saveGame(false, true);
        renderArcaneCasino();
    }

    function roguelikeLoseRun(reason = 'out of hands') {
        const msg = reason === 'out of hands'
            ? "You ran out of hands and couldn't meet the Chip Target. Your run is over."
            : "Your run has ended and all progress has been reset.";

        addToLog(msg, 'text-red-500');
        resetRoguelikeRunState(player.roguelikeBlackjackState);
        saveGame(false, true);
        renderArcaneCasino();
    }

    function roguelikeCashOut() {
        const state = player.roguelikeBlackjackState;
        const anteClearedIndex = state.currentAnteIndex;

        if (anteClearedIndex + 1 > (state.highestAnteCleared || 0)) {
            state.highestAnteCleared = anteClearedIndex + 1;
        }

        const anteData = ANTE_STRUCTURE[anteClearedIndex];
        const goldReward = state.buyIn * anteData.payoutRatio;
        player.gold += goldReward;

        addToLog('*** Run Complete! ***', 'text-yellow-200 font-bold text-lg');
        addToLog(`You cashed out after Ante ${anteClearedIndex + 1} and won ${goldReward}G!`, 'text-green-400 font-bold');

        resetRoguelikeRunState(state);
        updateStatsView();
        saveGame(false, true);
        renderArcaneCasino();
    }

    function roguelikeWinRun() {
        const state = player.roguelikeBlackjackState;
        state.highestAnteCleared = ANTE_STRUCTURE.length;

        const finalAnte = ANTE_STRUCTURE[ANTE_STRUCTURE.length - 1];
        const goldReward = state.buyIn * finalAnte.payoutRatio;
        player.gold += goldReward;

        addToLog('*** CONGRATULATIONS! ***', 'text-yellow-200 font-bold text-lg');
        addToLog('You defeated all 8 Antes and won the run!', 'text-green-400 font-bold');
        addToLog(`You are awarded the grand prize of ${goldReward}G!`, 'text-yellow-300');

        resetRoguelikeRunState(state);
        updateStatsView();
        saveGame(false, true);
        renderArcaneCasino();
    }

    // =============================================================================
    // SECTION 7D: VOID MARKET SHOP, CONJURE & ARCANA RITUALS
    // =============================================================================

    function generateRoguelikeShopStock() {
        const state = player.roguelikeBlackjackState;
        const stock = [...(state.shopLockedSlots || [])];
        const extraSlot = hasPatronSkill(state, 'Shopaholic') ? 1 : 0;
        const targetStockSize = 6 + extraSlot;
        const randomSlotsNeeded = (4 + extraSlot) - stock.length;

        for (let i = 0; i < randomSlotsNeeded; i++) {
            const roll = Math.random();
            let itemKey;
            if (roll < 0.30) itemKey = generateWeightedShopItem('passive');
            else if (roll < 0.50) itemKey = generateWeightedShopItem('consumable');
            else if (roll < 0.85) itemKey = generateWeightedShopItem(Math.random() < 0.5 ? 'conjure' : 'arcana_pack');
            else itemKey = generateWeightedShopItem('upgrade');

            if (itemKey) stock.push(itemKey);
        }

        if (randomSlotsNeeded > 0) {
            const commonPassive = generateWeightedShopItem('passive', 1);
            if (commonPassive) stock.push(commonPassive);

            const commonConsumable = generateWeightedShopItem('consumable', 1);
            if (commonConsumable) stock.push(commonConsumable);
        }

        let uniqueStock = [...new Set(stock)];
        const fallbackTypes = ['passive', 'consumable', 'arcana_pack', 'upgrade', 'conjure'];
        let attempt = 0;

        while (uniqueStock.length < targetStockSize && attempt < 15) {
            const randomType = fallbackTypes[Math.floor(Math.random() * fallbackTypes.length)];
            const fillItem = generateWeightedShopItem(randomType);
            if (fillItem && !uniqueStock.includes(fillItem)) {
                uniqueStock.push(fillItem);
            }
            attempt++;
        }

        state.shopStock = uniqueStock;
        return state.shopStock;
    }

    /**
     * Picks a weighted item key for the Void Market.
     * @param {string} type - 'passive' | 'consumable' | 'upgrade' | 'conjure' | 'arcana_pack'
     * @param {number|null} forcedRarity - Optional rarity tier (1–5) to force.
     */
    function generateWeightedShopItem(type, forcedRarity = null) {
        const state = player.roguelikeBlackjackState;
        let sourcePool;
        let filterPool;

        if (type === 'passive') {
            sourcePool = BJ_PASSIVE_MODIFIERS;
            filterPool = k => !state.passiveModifiers.includes(k);
        } else if (type === 'consumable') {
            sourcePool = BJ_CONSUMABLES;
            filterPool = () => true;
        } else if (type === 'upgrade') {
            sourcePool = BJ_RUN_UPGRADES;
            filterPool = k => {
                if (k === 'rerolls_to_hands' && state.runUpgrades.rerollsToHands) return false;
                if (k === 'cheaper_reroll' && state.runUpgrades.baseShopRerollCost === 1) return false;
                if (k === 'cheaper_locks' && state.runUpgrades.cheaperLocks) return false;
                return true;
            };
        } else if (type === 'conjure') {
            sourcePool = BJ_CONJURE_PACKS;
            filterPool = () => true;
        } else if (type === 'arcana_pack') {
            sourcePool = BJ_ARCANA_PACKS;
            filterPool = () => true;
        } else {
            return null;
        }

        const availableKeys = Object.keys(sourcePool).filter(filterPool);
        if (availableKeys.length === 0) return null;

        let chosenRarity = forcedRarity;
        if (!chosenRarity) {
            const roll = Math.random() * 100;
            if (roll < 60) chosenRarity = 1;
            else if (roll < 85) chosenRarity = 2;
            else if (roll < 95) chosenRarity = 3;
            else if (roll < 99) chosenRarity = 4;
            else chosenRarity = 5;
        }

        let poolByRarity = availableKeys.filter(k => sourcePool[k].rarity === chosenRarity);
        if (poolByRarity.length === 0) {
            for (let r = chosenRarity - 1; r >= 1; r--) {
                poolByRarity = availableKeys.filter(k => sourcePool[k].rarity === r);
                if (poolByRarity.length > 0) break;
            }
        }
        if (poolByRarity.length === 0) poolByRarity = availableKeys;

        return poolByRarity[Math.floor(Math.random() * poolByRarity.length)];
    }

    function buyRoguelikeTool(toolKey) {
        const state = player.roguelikeBlackjackState;
        let tool = null;
        let type = null;

        if (BJ_PASSIVE_MODIFIERS[toolKey])      { tool = BJ_PASSIVE_MODIFIERS[toolKey]; type = 'passive'; }
        else if (BJ_CONSUMABLES[toolKey])       { tool = BJ_CONSUMABLES[toolKey];       type = 'consumable'; }
        else if (BJ_RUN_UPGRADES[toolKey])      { tool = BJ_RUN_UPGRADES[toolKey];      type = 'upgrade'; }
        else if (BJ_CONJURE_PACKS[toolKey])     { tool = BJ_CONJURE_PACKS[toolKey];     type = 'conjure'; }
        else if (BJ_ARCANA_PACKS[toolKey])      { tool = BJ_ARCANA_PACKS[toolKey];      type = 'arcana_pack'; }

        if (!tool || state.currentCrookards < tool.cost) {
            addToLog("You can't afford that.", 'text-red-400');
            return;
        }

        // Enforce Passive & Consumable inventory slot limits before deducting Crookards
        if (type === 'passive' && state.passiveModifiers.length >= state.runUpgrades.passiveSlots) {
            addToLog(`Passive slots full (${state.runUpgrades.passiveSlots}). Sell a passive first!`, 'text-red-400');
            return;
        }
        if (type === 'consumable' && state.consumables.length >= state.runUpgrades.consumableSlots) {
            addToLog(`Consumable slots full (${state.runUpgrades.consumableSlots}). Sell or use one first!`, 'text-red-400');
            return;
        }

        state.currentCrookards -= tool.cost;
        state.shopStock = state.shopStock.filter(key => key !== toolKey);
        state.shopLockedSlots = state.shopLockedSlots.filter(key => key !== toolKey);

        if (type === 'passive') {
            state.passiveModifiers.push(toolKey);
        } else if (type === 'consumable') {
            state.consumables.push(toolKey);
        } else if (type === 'upgrade') {
            tool.apply(state);
            if (toolKey === 'cheaper_reroll') {
                state.shopRerollCost = state.runUpgrades.baseShopRerollCost;
            }
        } else if (type === 'conjure') {
            addToLog(`You pay ${tool.cost} Crookards. The shaman begins the ritual...`, 'text-yellow-300');
            const conjuredCards = [];
            const enhancements = Object.keys(BJ_ARCANA_RITUALS).filter(k => BJ_ARCANA_RITUALS[k].subType === 'enhancement');

            for (let i = 0; i < tool.conjure; i++) {
                const randomCard = {
                    ...MASTER_CARD_LIST[Math.floor(Math.random() * MASTER_CARD_LIST.length)],
                    uniqueId: _makeCardUid('conj')
                };

                if (enhancements.length > 0 && Math.random() < 0.20) {
                    const randomArcanaKey = enhancements[Math.floor(Math.random() * enhancements.length)];
                    BJ_ARCANA_RITUALS[randomArcanaKey].apply(randomCard);
                    addToLog(`The conjured ${randomCard.value}${randomCard.suit} feels... different. It is now ${randomCard.abilityName}!`, 'text-purple-300');
                }
                conjuredCards.push(randomCard);
            }

            state.gamePhase = 'conjuring';
            state.conjurePackDisplay = { packKey: toolKey, cards: conjuredCards, chosenIndices: [] };
            renderRoguelikeConjure();
            return;
        } else if (type === 'arcana_pack') {
            addToLog(`You pay ${tool.cost} Crookards for the ${tool.name} ritual...`, 'text-yellow-300');
            const arcanaChoices = [];
            const availableArcana = Object.keys(BJ_ARCANA_RITUALS);

            for (let i = 0; i < tool.conjure && availableArcana.length > 0; i++) {
                const randIndex = Math.floor(Math.random() * availableArcana.length);
                arcanaChoices.push(availableArcana.splice(randIndex, 1)[0]);
            }

            state.gamePhase = 'arcana_choice';
            state.arcanaPackDisplay = { packKey: toolKey, arcana: arcanaChoices, chosenKey: null };
            renderRoguelikeArcanaChoice();
            return;
        }

        addToLog(`Purchased: ${tool.name}!`, 'text-green-300');
        renderRoguelikeShop();
    }

    function roguelikeRerollShop() {
        const state = player.roguelikeBlackjackState;

        if (hasPatronSkill(state, 'Shopaholic')) {
            addToLog("Shopaholic! Reroll is free.", "text-yellow-300");
            state.shopStock = [];
            renderRoguelikeShop();
            return;
        }

        const cost = state.shopRerollCost;
        if (state.currentCrookards < cost) {
            addToLog("Not enough Crookards to reroll.", 'text-red-400');
            return;
        }

        state.currentCrookards -= cost;
        state.shopRerollCost *= 2;
        addToLog(`Rerolled shop for ${cost} Crookards. Next reroll costs ${state.shopRerollCost} Crookards.`, "text-yellow-300");
        state.shopStock = [];
        renderRoguelikeShop();
    }

    function toggleShopLock(itemKey) {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'shop') return;

        const lockCost = state.runUpgrades.cheaperLocks ? 1 : (state.shopLockCost || 2);
        const index = state.shopLockedSlots.indexOf(itemKey);
        const itemName = getItemDetails(itemKey)?.name || itemKey;

        if (index > -1) {
            state.shopLockedSlots.splice(index, 1);
            addToLog(`You unlocked ${itemName}. It will be removed on the next reroll.`, 'text-gray-400');
        } else {
            if (state.currentCrookards < lockCost) {
                addToLog(`You need ${lockCost} Crookards to lock that item.`, 'text-red-400');
                return;
            }
            state.currentCrookards -= lockCost;
            state.shopLockedSlots.push(itemKey);
            addToLog(`You paid ${lockCost} Crookards to lock ${itemName}. It is safe from rerolls.`, 'text-yellow-300');
        }
        renderRoguelikeShop();
    }

    // --- Selling Helpers (Shared between Hand UI and Shop UI) ---
    function _sellPassiveInternal(key, allowedPhase, renderFn) {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== allowedPhase) return;

        const mod = BJ_PASSIVE_MODIFIERS[key];
        const index = state.passiveModifiers.indexOf(key);
        if (!mod || index === -1) return;

        state.passiveModifiers.splice(index, 1);
        const sellPrice = Math.floor(mod.cost * 0.5);
        state.currentCrookards += sellPrice;
        addToLog(`You sold ${mod.name} for ${sellPrice} Crookards.`, 'text-yellow-300');
        renderFn();
    }

    function _sellConsumableInternal(index, allowedPhase, renderFn) {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== allowedPhase) return;
        if (index < 0 || index >= state.consumables.length) return;

        const [key] = state.consumables.splice(index, 1);
        const item = BJ_CONSUMABLES[key];
        if (!item) return;

        const sellPrice = Math.floor(item.cost * 0.5);
        state.currentCrookards += sellPrice;
        addToLog(`You sold ${item.name} for ${sellPrice} Crookards.`, 'text-yellow-300');
        renderFn();
    }

    const sellRoguelikePassive = (key) => _sellPassiveInternal(key, 'player_draft', renderRoguelikeHandUI);
    const sellRoguelikeConsumable = (idx) => _sellConsumableInternal(idx, 'player_draft', renderRoguelikeHandUI);
    const sellRoguelikePassiveShop = (key) => _sellPassiveInternal(key, 'shop', renderRoguelikeShop);
    const sellRoguelikeConsumableShop = (idx) => _sellConsumableInternal(idx, 'shop', renderRoguelikeShop);

    // --- Conjure Pack Selection ---
    function buyConjurePack(packKey) {
        buyRoguelikeTool(packKey);
    }

    function selectConjuredCard(cardIndex) {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'conjuring') return;

        const pack = BJ_CONJURE_PACKS[state.conjurePackDisplay.packKey];
        if (!pack) return;

        const { chosenIndices } = state.conjurePackDisplay;
        const idx = chosenIndices.indexOf(cardIndex);

        if (idx > -1) {
            chosenIndices.splice(idx, 1);
        } else {
            chosenIndices.push(cardIndex);
            if (chosenIndices.length > pack.choose) chosenIndices.shift();
        }
        renderRoguelikeConjure();
    }

    function confirmConjuredCards() {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'conjuring') return;

        const { packKey, cards, chosenIndices } = state.conjurePackDisplay;
        const pack = BJ_CONJURE_PACKS[packKey];

        if (chosenIndices.length !== pack.choose) {
            addToLog("You have not chosen the correct number of cards.", 'text-red-400');
            return;
        }

        const cardsAdded = [];
        chosenIndices.forEach(index => {
            const card = cards[index];
            if (!card) return;
            if (!card.uniqueId) card.uniqueId = _makeCardUid('conj');
            if (card.ability) {
                state.cardEnhancements[card.uniqueId] = { name: card.abilityName, ability: card.ability };
            }
            state.masterDeckList.push(card);
            state.deck.push(card);
            cardsAdded.push(`${card.value}${card.suit}`);
        });

        shuffleDeck(state.deck);
        addToLog(`You have bound the following cards to your fate: ${cardsAdded.join(', ')}.`, 'text-green-300');

        state.gamePhase = 'shop';
        state.conjurePackDisplay = { packKey: null, cards: [], chosenIndices: [] };
        renderRoguelikeShop();
    }

    function cancelConjure() {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'conjuring') return;

        addToLog("You step away from the ritual.", 'text-gray-400');
        state.gamePhase = 'shop';
        state.conjurePackDisplay = { packKey: null, cards: [], chosenIndices: [] };
        renderRoguelikeShop();
    }

    // --- Arcana Pack Choice & Card Selection ---
    function selectArcanaChoice(arcanaKey) {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'arcana_choice') return;
        state.arcanaPackDisplay.chosenKey = arcanaKey;
        renderRoguelikeArcanaChoice();
    }

    function confirmArcanaChoice() {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'arcana_choice') return;

        const chosenKey = state.arcanaPackDisplay.chosenKey;
        if (!chosenKey) {
            addToLog("You must choose an Arcana.", 'text-red-400');
            return;
        }

        const arcana = BJ_ARCANA_RITUALS[chosenKey];
        addToLog(`You have chosen the ${arcana.name} ritual.`, 'text-purple-300');
        state.arcanaPackDisplay = null;

        if (arcana.subType === 'ritual_immediate') {
            arcana.apply(state);
            addToLog("The ritual is complete. You feel your fate shift!", 'text-purple-400');
            state.gamePhase = 'shop';
            renderRoguelikeShop();
        } else {
            state.gamePhase = 'arcana_selection';
            state.activeArcanaKey = chosenKey;
            state.arcanaSelection = { cardIds: [], arcanaKey: chosenKey };
            renderRoguelikeArcanaSelection();
        }
    }

    function cancelArcanaChoice() {
        const state = player.roguelikeBlackjackState;
        if (state.gamePhase !== 'arcana_choice') return;

        const packKey = state.arcanaPackDisplay.packKey;
        const tool = BJ_ARCANA_PACKS[packKey];
        if (tool) {
            state.currentCrookards += tool.cost;
            state.shopStock.push(packKey);
        }

        addToLog("You step away from the Arcana ritual, your Crookards returned.", "text-gray-400");
        state.gamePhase = 'shop';
        state.arcanaPackDisplay = null;
        renderRoguelikeShop();
    }

    function applyArcanaToCard(arcanaKey, cardUniqueId) {
        const state = player.roguelikeBlackjackState;
        const arcana = BJ_ARCANA_RITUALS[arcanaKey];
        const card = state.masterDeckList.find(c => c.uniqueId === cardUniqueId);

        if (!arcana || !card) {
            cancelArcanaSelection();
            return;
        }

        const selection = state.arcanaSelection;

        // 1. Single-Card Enhancements
        if (arcana.subType === 'enhancement') {
            if (arcanaKey === 'arcana_emperor' && !['J', 'Q', 'K'].includes(card.value)) {
                renderRoguelikeArcanaSelection(null, "The Emperor only enhances Face Cards (J, Q, K).");
                return;
            }
            if (state.cardEnhancements[card.uniqueId]) {
                const oldName = state.cardEnhancements[card.uniqueId].name || 'previous enhancement';
                addToLog(`The new ritual for ${arcana.name} overrides the old ${oldName}!`, 'text-purple-400 font-bold');
            }
            arcana.apply(card);
            state.cardEnhancements[card.uniqueId] = { name: card.abilityName, ability: card.ability };
            addToLog(`The ${arcana.name} ritual is complete. Your ${card.value}${card.suit} is now ${card.abilityName}!`, 'text-purple-300');
            finishArcanaSelection();
            return;
        }

        // 2. Single-Pick Rituals
        if (arcana.subType === 'ritual_pick_1_erase' || arcana.subType === 'ritual_pick_1_copy_2') {
            executeArcanaRitual(arcanaKey, [cardUniqueId]);
            return;
        }

        // 3. Suit Picker
        if (arcana.subType === 'ritual_pick_suit') {
            renderArcanaSuitPicker(arcanaKey);
            return;
        }

        // 4. Multi-Card Rituals (validates card constraints per subType)
        const isFaceCard = ['J', 'Q', 'K'].includes(card.value);
        const isNumberCard = ['2', '3', '4', '5', '6', '7', '8', '9', '10'].includes(card.value);

        if (arcana.subType === 'ritual_pick_3_double_chips' && isFaceCard) {
            renderRoguelikeArcanaSelection(null, "The Hierophant only affects Number cards (A, 2-10).");
            return;
        }
        if (arcana.subType === 'ritual_pick_2_transform_up' && !isNumberCard) {
            renderRoguelikeArcanaSelection(null, "Select Number cards (2-10) to ascend into Face cards.");
            return;
        }
        if (arcana.subType === 'ritual_pick_2_transform_down' && !isFaceCard) {
            renderRoguelikeArcanaSelection(null, "Select Face cards (J, Q, K) to revert into Number cards.");
            return;
        }

        const existingIdx = selection.cardIds.indexOf(cardUniqueId);
        if (existingIdx > -1) {
            selection.cardIds.splice(existingIdx, 1);
        } else {
            selection.cardIds.push(cardUniqueId);
        }

        const requiredClicksMap = {
            'ritual_pick_4_erase': Math.min(4, Math.max(1, state.masterDeckList.length)),
            'ritual_pick_3_double_chips': Math.min(3, Math.max(1, state.masterDeckList.length)),
            'ritual_pick_2_pair': 2,
            'ritual_pick_2_fuse': 2,
            'ritual_pick_2_enhance': 2,
            'ritual_pick_2_transform_up': 2,
            'ritual_pick_2_transform_down': 2
        };
        const requiredClicks = requiredClicksMap[arcana.subType] || 2;

        if (selection.cardIds.length >= requiredClicks) {
            executeArcanaRitual(arcanaKey, selection.cardIds);
        } else {
            const remaining = requiredClicks - selection.cardIds.length;
            const statusText = arcana.subType === 'ritual_pick_4_erase'
                ? `Selected ${selection.cardIds.length}/4 cards. Pick up to ${remaining} more or Confirm Erase.`
                : `Select ${remaining} more card(s).`;
            renderRoguelikeArcanaSelection(null, statusText);
        }
    }

    function executeArcanaRitual(arcanaKey, cardIds) {
        const state = player.roguelikeBlackjackState;
        const arcana = BJ_ARCANA_RITUALS[arcanaKey];
        if (!arcana || !cardIds || cardIds.length === 0) return;

        const cards = cardIds.map(id => state.masterDeckList.find(c => c.uniqueId === id)).filter(Boolean);
        if (cards.length === 0) {
            finishArcanaSelection();
            return;
        }

        switch (arcana.subType) {
            case 'ritual_pick_1_erase':
                state.masterDeckList = state.masterDeckList.filter(c => c.uniqueId !== cardIds[0]);
                delete state.cardEnhancements[cardIds[0]];
                state.currentCrookards += 10;
                state.currentRerollsLeft += 1;
                addToLog(`Your ${cards[0].value}${cards[0].suit} has been erased. You gain 10 Crookards and 1 Reroll.`, 'text-purple-300');
                break;

            case 'ritual_pick_2_transform_up': {
                const labels = cards.map(c => `${c.value}${c.suit}`).join(', ');
                cards.forEach(card => {
                    card.value = ['J', 'Q', 'K'][Math.floor(Math.random() * 3)];
                    card.weight = 10;
                });
                addToLog(`Your ${labels} ascend into Face Cards!`, 'text-purple-300');
                break;
            }

            case 'ritual_pick_2_transform_down': {
                const labels = cards.map(c => `${c.value}${c.suit}`).join(', ');
                cards.forEach(card => {
                    const newNum = ['2', '3', '4', '5', '6', '7', '8', '9', '10'][Math.floor(Math.random() * 9)];
                    card.value = newNum;
                    card.weight = parseInt(newNum, 10);
                });
                addToLog(`Your ${labels} revert into Number Cards!`, 'text-purple-300');
                break;
            }

            case 'ritual_pick_2_enhance':
                cards.forEach(card => {
                    arcana.apply(card);
                    state.cardEnhancements[card.uniqueId] = { name: card.abilityName, ability: card.ability };
                });
                addToLog(`${cards.map(c => `${c.value}${c.suit}`).join(' and ')} are now ${cards[0].abilityName}!`, 'text-purple-300');
                break;

            case 'ritual_pick_3_double_chips':
                cards.forEach(card => {
                    card.ability = 'hierophant';
                    card.abilityName = 'Doubled';
                    state.cardEnhancements[card.uniqueId] = { name: card.abilityName, ability: card.ability };
                });
                addToLog(`${cards.map(c => `${c.value}${c.suit}`).join(', ')} now grant Double Base Chips!`, 'text-purple-300');
                break;

            case 'ritual_pick_1_copy_2': {
                const src = cards[0];
                const copy1 = { ...src, uniqueId: _makeCardUid('copy') };
                const copy2 = { ...src, uniqueId: _makeCardUid('copy') };
                if (src.ability) {
                    state.cardEnhancements[copy1.uniqueId] = { name: copy1.abilityName, ability: copy1.ability };
                    state.cardEnhancements[copy2.uniqueId] = { name: copy2.abilityName, ability: copy2.ability };
                }
                state.masterDeckList.push(copy1, copy2);
                addToLog(`Two copies of ${src.value}${src.suit} have been added to your deck!`, 'text-purple-300');
                break;
            }

            case 'ritual_pick_4_erase': {
                const cardNames = cards.map(c => `${c.value}${c.suit}`).join(', ');
                state.masterDeckList = state.masterDeckList.filter(c => !cardIds.includes(c.uniqueId));
                cardIds.forEach(id => delete state.cardEnhancements[id]);
                addToLog(`The following cards have been purged from your deck: ${cardNames}.`, 'text-purple-300');
                break;
            }

            case 'ritual_pick_2_pair':
                state.cardPairs.push([cardIds[0], cardIds[1]]);
                cards[0].ability = 'lover'; cards[0].abilityName = 'Lover';
                cards[1].ability = 'lover'; cards[1].abilityName = 'Lover';
                state.cardEnhancements[cardIds[0]] = { name: 'Lover', ability: 'lover' };
                state.cardEnhancements[cardIds[1]] = { name: 'Lover', ability: 'lover' };
                addToLog(`Your ${cards[0].value}${cards[0].suit} and ${cards[1].value}${cards[1].suit} are now Fated Lovers!`, 'text-purple-300');
                break;

            case 'ritual_pick_2_fuse': {
                const [cardA, cardB] = cards;
                const isAceA = cardA.value === 'A';
                const isAceB = cardB.value === 'A';
                const hasAce = isAceA || isAceB;

                let newValue;
                let newWeight;
                if (hasAce) {
                    newValue = 'A';
                    if (isAceA && isAceB) newWeight = 12;
                    else if (isAceA) newWeight = 11 + cardB.weight;
                    else newWeight = cardA.weight + 11;
                } else {
                    newValue = `${cardA.value}+${cardB.value}`;
                    newWeight = cardA.weight + cardB.weight;
                }

                const newCard = {
                    value: newValue,
                    suit: cardA.suit,
                    weight: newWeight,
                    uniqueId: _makeCardUid('chim'),
                    ability: 'fused',
                    abilityName: 'Chimeric'
                };

                // Fixed: actually remove fused components and insert the new Chimeric card into masterDeckList
                state.masterDeckList = state.masterDeckList.filter(c => c.uniqueId !== cardA.uniqueId && c.uniqueId !== cardB.uniqueId);
                delete state.cardEnhancements[cardA.uniqueId];
                delete state.cardEnhancements[cardB.uniqueId];
                state.masterDeckList.push(newCard);
                state.cardEnhancements[newCard.uniqueId] = { name: newCard.abilityName, ability: newCard.ability };

                addToLog(`Fused ${cardA.value}${cardA.suit} and ${cardB.value}${cardB.suit} into Chimeric ${newCard.value}${newCard.suit} (Weight ${newCard.weight})!`, 'text-purple-300');
                break;
            }
        }

        // Fixed: every ritual now cleanly closes the modal and returns to the Void Market
        finishArcanaSelection();
    }

    function applyArcanaRitual_Suit(arcanaKey, suit) {
        const state = player.roguelikeBlackjackState;
        state.deckAbilities.suitRoyals = suit;
        addToLog(`All ${suit} cards in your deck will now be considered Face Cards!`, 'text-purple-300');
        closeArcanaSuitPicker();
        finishArcanaSelection();
    }

    function finishArcanaSelection() {
        const state = player.roguelikeBlackjackState;
        state.gamePhase = 'shop';
        state.activeArcanaKey = null;
        state.arcanaSelection = null;
        closeArcanaSelection();
        renderRoguelikeShop();
    }

    function cancelArcanaSelection() {
        const state = player.roguelikeBlackjackState;
        addToLog("You step away from the ritual, forfeiting the Arcana.", "text-gray-400");
        state.activeArcanaKey = null;
        state.arcanaSelection = null;
        state.gamePhase = 'shop';
        closeArcanaSelection();
        renderRoguelikeShop();
    }

    function getRandomCardEnhancement() {
        const enhancements = Object.keys(BJ_ARCANA_RITUALS).filter(k => BJ_ARCANA_RITUALS[k].subType === 'enhancement');
        if (enhancements.length === 0) return null;
        return BJ_ARCANA_RITUALS[enhancements[Math.floor(Math.random() * enhancements.length)]];
    }