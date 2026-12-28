import { describe, expect, test } from 'bun:test';
import { CONGRATS_TOPICS, readPhotoName, shapeCongrats, validateCongrats } from './congrats';

const photos = [
    'white-duck-holding-two-roses__f20-40-50__11111111.jpg', 'cat-driving-a-car__f22-41-50__w10-90-50__22222222.jpg', 'dog-with-glasses__f8-38-40__33333333.jpg',
    'owl-staring__f60-90-50__44444444.jpg', 'raccoon-eating-a-chip__f10-30-50__55555555.jpg', 'frog-with-a-leaf__f30-45-50__66666666.jpg',
].map(readPhotoName);
const topic = CONGRATS_TOPICS.find((t) => t.id === 'loves-you')!;
const good = (): any => ({
    cover_photo: 1,
    prizes: [
        { photo: 2, title: 'a getaway chauffeur', body: "you texted 'rough day' at 4 and she's already outside with fries", box: 'your job: pick the music' },
        { photo: 3, title: 'a record keeper', body: "she saves her good days in her bpd app (dbt-mind) for when it gets rough and you're in most of them", entries: [{ time: '12:20', mood: 8, text: 'you waved from the bus' }, { time: '21:05', mood: 9, text: 'you saved me the last dumpling' }] },
        { photo: 4, title: 'a night guard', body: 'someone called you mid in 2019 and she still knows his full name', box: 'your job: never tell her where he works' },
        { photo: 5, title: 'the big half', body: 'she breaks the cookie in two and gives you the side with more chips', box: 'your job: say thank you like a king' },
        { photo: 6, title: 'a roof', body: 'it rained on the walk home and her jacket was over your head first', box: 'anyway go bring her a dry hoodie' },
    ],
    description: 'he works at a mattress store by the way',
});

describe('congrats', () => {
    test('twenty topics, each its own', () => {
        expect(CONGRATS_TOPICS.length).toBe(20);
        expect(new Set(CONGRATS_TOPICS.map((t) => t.id)).size).toBe(20);
        expect(new Set(CONGRATS_TOPICS.map((t) => t.cover)).size).toBe(20);
        for (const t of CONGRATS_TOPICS) expect(t.cover.split('\n').every((l) => l.length <= 24)).toBe(true);
    });
    test('a photo name says what it shows and where the face is', () => {
        expect(photos[1]).toEqual({ name: 'cat-driving-a-car__f22-41-50__w10-90-50__22222222.jpg', shows: 'cat driving a car', top: 22, bottom: 41 });
        expect(readPhotoName('plain-cat__99999999.jpg').top).toBeNull();
    });
    test('accepts a clean post', () => { expect(validateCongrats(good(), topic, photos)).toEqual([]); });
    test('one photo per slide, a roomy one for the app', () => {
        const twice = good(); twice.prizes[0].photo = 1;
        expect(validateCongrats(twice, topic, photos).join(' ')).toContain('own photo');
        const low = good(); low.prizes[1].photo = 4; low.prizes[2].photo = 3;
        expect(validateCongrats(low, topic, photos).join(' ')).toContain('[roomy]');
    });
    test('no clipped sentences, stereotypes, adverts, dashes or repeats', () => {
        const say = (body: string) => { const p = good(); p.prizes[2].body = body; return validateCongrats(p, topic, photos, ['a roof / it rained and she held her jacket over you']).join(' '); };
        expect(say('someone called you mid at work today. now she is on exhibit c')).toContain('one flowing sentence');
        expect(say('she gets so jealous when someone else calls you cute at work')).toContain('stereotype');
        expect(say('you should download this one today because it knows his full name')).toContain('advert');
        expect(say('someone called you mid in 2019 — she still knows his full name')).toContain('dashes');
        expect(say('someone called you mid in 2019 and she still knows his name')).toContain('already posted');
    });
    test('the app is on slide 3 only', () => {
        const none = good(); none.prizes[1].body = 'she saves her good days for when it gets rough and you are in most of them';
        expect(validateCongrats(none, topic, photos).join(' ')).toContain('bpd app (dbt-mind)');
        const other = good(); other.prizes[3].box = 'your job: open the app too';
        expect(validateCongrats(other, topic, photos).join(' ')).toContain('only on the second prize');
    });
    test('the client gets numbered prizes, phone quotes and photo names', () => {
        const x = shapeCongrats(topic, good(), photos);
        expect(x.cover).toEqual({ title: 'congrats,\na bpd girl loves you', body: 'you get:', photo: photos[0]!.name });
        expect(x.prizes[0].title).toBe('1. a getaway chauffeur');
        expect(x.prizes[0].body).toContain('‘rough day’');
        expect(x.prizes[1].entries).toHaveLength(2);
        expect(x.prizeNames[4]).toStartWith('a roof / it rained');
    });
});
