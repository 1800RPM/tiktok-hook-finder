import { describe, expect, test } from 'bun:test';
import { copiesOriginal, parseOriginal } from './ugc_original';

describe('original next to his clip', () => {
    const detail = {
        desc: 'not leg day', author: { unique_id: 'sav' }, statistics: { play_count: 33 },
        interaction_stickers: [{ text_info: 'my alarm wont stop until I do 15 squats' }, { text_info: '' }],
        video: { duration: 18467, play_addr: { url_list: ['https://a/1', 'https://a/2'] }, play_addr_h264: { url_list: ['https://a/1'] } },
    };
    test('reads video, text layer and length', () => {
        expect(parseOriginal(detail)).toEqual({ handle: 'sav', plays: 33, sec: 18.5, caption: 'not leg day', text: 'my alarm wont stop until I do 15 squats', videoUrls: ['https://a/1', 'https://a/2'] });
    });
    test('slideshows and removed videos give nothing', () => {
        expect(parseOriginal({ ...detail, image_post_info: {} })).toBeNull();
        expect(parseOriginal(undefined)).toBeNull();
        expect(parseOriginal({ video: {} })).toBeNull();
    });
    test('same build is fine, same sentence is not', () => {
        const o = 'Crashing out bc my alarm won’t turn off until I do 15 squats 😭';
        expect(copiesOriginal("crashing out bc my alarm won't shut up", o)).toBe(true);
        expect(copiesOriginal('typing bubble disappeared and now my dbt app wants 20 squats about it', o)).toBe(false);
        expect(copiesOriginal('my dbt app', '')).toBe(false);
    });
});
