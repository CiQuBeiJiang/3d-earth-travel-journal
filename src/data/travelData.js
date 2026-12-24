import { parseDate } from '../utils/locations';
import samples from './samples.json';

/** What the journal shows until something is saved. The desktop app starts from the same file. */
export const travelData = samples;

// `former` is what the samples said before, and may still be saved in someone's journal
const TEXTS = {
    'chengdu-cn': {
        en: {
            title: "Pandas, Then Mapo Tofu",
            description: "We watched a panda lie back on its logs and work through one stick of bamboo for half an hour. Lunch was mapo tofu, numbing and far too hot, with two bowls of rice.\n\nIn the afternoon we walked between red walls and tall bamboo, and the traffic outside simply disappeared."
        },
        former: {
            title: "The City of Pandas and Spices",
            description: "Chengdu is absolutely incredible. The food here is the perfect mix of spicy and numbing (mala). Visiting the Panda Breeding Base was a dream come true, and strolling through Jinli Street at night felt like traveling back in time. Can't wait to go back and eat more hotpot!"
        }
    },
    'tokyo-jp': {
        en: {
            title: "Cherry Blossoms at Their Best",
            description: "The trees along the river were in full bloom, and every breeze dropped petals into the water. Past the tall wooden gate of Meiji Shrine the city went quiet.\n\nBy evening we were in Akihabara, looking up at signs stacked on signs."
        },
        former: {
            title: "Cherry Blossoms and Neon Lights",
            description: "A beautiful tapestry of the future and the past. Walked through the serene Meiji Shrine in the morning and experienced the sensory overload of Akihabara by night. The cherry blossoms were at their peak!"
        }
    },
    'paris-fr': {
        en: {
            title: "When the Tower Lit Up",
            description: "We spent the day on the slopes of Montmartre, with the whole city at the end of the street. At dusk we waited under the Eiffel Tower, and when it began to sparkle everyone went quiet.\n\nLater we passed the Louvre, its pyramid mirrored in the water and hardly anyone around."
        },
        former: {
            title: "A Romantic Getaway",
            description: "Spent days wandering through the Louvre and evenings sitting at cafes in Le Marais. The Eiffel Tower sparkling at night never gets old."
        }
    },
    'newyork-us': {
        en: {
            title: "A Snowy Christmas",
            description: "Central Park had a thin layer of snow in the morning and almost nobody by the bridge. At dusk we went up Rockefeller Center and watched the Empire State Building light up.\n\nThen the Christmas lights down on the plaza, stamping our feet from the cold and not wanting to leave."
        },
        former: {
            title: "The City That Never Sleeps",
            description: "Christmas in New York is magical. Ice skating at Rockefeller Center, catching a Broadway show, and eating dollar slices of pizza in the cold!"
        }
    }
};

/** All CC BY 2.0, which asks for the author to be named wherever the photo is shown. */
const PHOTO_CREDITS = {
    'samples/chengdu-panda.jpg': { author: "Matt Spurr", url: 'https://www.flickr.com/photos/50548240@N06/5563670625/' },
    'samples/chengdu-mapo-tofu.jpg': { author: "Prince Roy", url: 'https://www.flickr.com/photos/princeroy/423725713/' },
    'samples/chengdu-red-wall.jpg': { author: "Prince Roy", url: 'https://www.flickr.com/photos/princeroy/423725392/' },
    'samples/tokyo-blossoms.jpg': { author: "Guilhem Vellut", url: 'https://www.flickr.com/photos/o_0/13593860795/' },
    'samples/tokyo-meiji-shrine.jpg': { author: "Yasuyuki HIRATA", url: 'https://www.flickr.com/photos/hirata_yasuyuki/3914972131/' },
    'samples/tokyo-akihabara.jpg': { author: "Jon Rawlinson", url: 'https://www.flickr.com/photos/london/354784734/' },
    'samples/paris-eiffel.jpg': { author: "Selena N. B. H.", url: 'https://www.flickr.com/photos/moonlightbulb/2625422225/' },
    'samples/paris-louvre.jpg': { author: "David O'Hare", url: 'https://www.flickr.com/photos/30884177@N08/5079091912/' },
    'samples/paris-montmartre.jpg': { author: "Gon LH", url: 'https://www.flickr.com/photos/gonzalolha/15489191128/' },
    'samples/newyork-central-park.jpg': { author: "Matt Robinson", url: 'https://www.flickr.com/photos/fumauk/11390092333/' },
    'samples/newyork-skyline.jpg': { author: "MK Feeney", url: 'https://www.flickr.com/photos/feeney1982/12482680215/' },
    'samples/newyork-lights.jpg': { author: "Rob Young", url: 'https://www.flickr.com/photos/rob-young/11655069286/' }
};

export const photoCredit = photo => PHOTO_CREDITS[photo] ?? null;

/** Whether this is a sample as it came. Once its text, date or photos are changed, it is the user's own memory. */
export function isUntouchedSample({ id, title, description, date, photos = [] }) {
    const sample = samples.find(sample => sample.id === id);
    if (!sample) return false;
    const { en, former } = TEXTS[id];
    const [shown, original] = [parseDate(date), parseDate(sample.date)];
    return [sample, en, former].some(text => text.title === title)
        && [sample, en, former].some(text => text.description === description)
        && shown?.year === original.year && shown.month === original.month && !shown.day
        && photos.every(photo => /^samples\/|^https:\/\/picsum\.photos\//.test(photo));
}

/**
 * Shows a sample in the interface language. A title, text or set of photos the user has changed
 * is theirs and stays as it is.
 */
export function localizeSample(location, language) {
    const sample = samples.find(({ id }) => id === location.id);
    if (!sample) return location;

    const { en, former } = TEXTS[sample.id];
    const shown = { ...location };
    for (const key of ['title', 'description']) {
        if ([sample[key], en[key], former[key]].includes(location[key])) shown[key] = (language === 'en' ? en : sample)[key];
    }
    // The first samples came with random pictures
    if (location.photos?.length && location.photos.every(photo => photo.startsWith('https://picsum.photos/'))) shown.photos = sample.photos;
    return shown;
}
