const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const TwitterScraper = require('../backend/twitter-scraper');
const CommandHandler = require('../backend/bot-handlers/command-handler');

function botWithScraper() {
    const scraper = new TwitterScraper();
    scraper.isActiveHours = () => true;
    const messages = [];
    const handler = new CommandHandler({
        scraper,
        sendMessage: async (_, message) => messages.push(message)
    });
    return { handler, messages };
}

test('el cierre del proveedor no se anuncia como una búsqueda vacía', async () => {
    const originalGet = axios.get;
    let calls = 0;
    axios.get = async () => {
        calls++;
        const error = new Error('Gone');
        error.response = { status: 410, data: { code: 'service_discontinued' } };
        throw error;
    };
    try {
        const { handler, messages } = botWithScraper();
        await handler.handleScrape(1);
        assert.match(messages.at(-1), /TwitterAPI\.io.*410/);
        await handler.handleUrgentScraping(1);
        assert.match(messages.at(-1), /TwitterAPI\.io.*410/);
        assert.equal(calls, 2);
    } finally {
        axios.get = originalGet;
    }
});

test('una búsqueda válida sin tweets mantiene los mensajes de ambos comandos', async () => {
    const originalGet = axios.get;
    axios.get = async () => ({ status: 200, data: { tweets: [] } });
    try {
        const { handler, messages } = botWithScraper();
        await handler.handleScrape(1);
        assert.match(messages.at(-1), /No se obtuvieron tweets nuevos/);
        await handler.handleUrgentScraping(1);
        assert.match(messages.at(-1), /No hay tweets nuevos/);
    } finally {
        axios.get = originalGet;
    }
});
