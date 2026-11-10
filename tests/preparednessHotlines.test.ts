import test from 'node:test';
import assert from 'node:assert/strict';
import { groupPreparednessHotlines, searchHotlineGroups, hotlineDialUrl } from '../src/components/common/preparednessHotlines';
import type { EmergencyContact } from '../src/services/emergency';
const contact = (id: string, name: string, type = 'Support', priority = 9): EmergencyContact => ({ id, name, type, number: '000-000-' + id.replace(/\D/g, '').padStart(4, '0'), priority, isActive: true });
test('four primary cards always exist without fabricated numbers', () => {
 const result = groupPreparednessHotlines([]);assert.deepEqual(result.primary.map(group => group.name), ['Balagtas Rescue (MDRRMO)','BFP Balagtas','PNP Balagtas','Balagtas Municipal Health Office']);assert.ok(result.primary.every(group=>group.contacts.length===0));assert.equal(result.other.length,0);
});
test('local agency numbers are grouped and existing priority determines the primary', () => {
 const records=[contact('1','BFP Balagtas Smart','Fire',4),contact('2','BFP Balagtas Landline','Fire',1),contact('3','PNP Balagtas','Police'),contact('4','Balagtas MDRRMO','Emergency'),contact('5','Balagtas Municipal Health Office','Medical'),contact('6','BFP Guiguinto','Fire')];const before=JSON.stringify(records);const result=groupPreparednessHotlines(records);assert.deepEqual(result.primary[1].contacts.map(item=>item.id),['2','1']);assert.equal(result.primary[1].primaryContactId,'2');assert.equal(result.other[0].contacts[0].id,'6');assert.equal(JSON.stringify(records),before);
});
test('every original contact and dialable number survives agency grouping', () => {
 const records=[contact('1','PAGASA Hotline 1'),contact('2','PAGASA Hotline 2'),contact('3','Unknown Service'),contact('4','PNP Balagtas'),contact('5','PNP Balagtas')];const result=groupPreparednessHotlines(records);const stored=[...result.primary,...result.other].flatMap(group=>group.contacts);assert.deepEqual(stored.map(item=>item.id).sort(),records.map(item=>item.id).sort());for(const original of records)assert.equal(stored.find(item=>item.id===original.id)?.number,original.number);assert.equal(result.other.find(group=>group.name.startsWith('PAGASA'))?.contacts.length,2);
});
test('color categories distinguish response, police, medical, coordination, and neutral agencies', () => {
 const result=groupPreparednessHotlines([contact('1','MDRRMO','Emergency'),contact('2','PNP Police','Police'),contact('3','Medical Clinic','Health'),contact('4','Bulacan PDRRMC','Emergency'),contact('5','NDRRMC','Emergency'),contact('6','Red Cross','Emergency'),contact('7','PAGASA','Weather'),contact('8','DSWD','Emergency')]);assert.deepEqual(result.other.map(group=>group.category),['response','police','medical','coordination','coordination','other','other','other']);
});
test('search reaches secondary numbers without changing primary identity or the saved catalog', () => {
 const records=[contact('1','BFP Balagtas Landline','Fire',1),contact('2','BFP Balagtas Mobile','Fire',2),contact('3','PAGASA Hotline')];const result=groupPreparednessHotlines(records);const matched=searchHotlineGroups(result.primary,'0000000002');assert.equal(matched[0].contacts[0].id,'2');assert.equal(matched[0].primaryContactId,'1');assert.equal(result.primary[1].contacts.length,2);assert.equal(searchHotlineGroups(result.other,'PAGASA').length,1);assert.equal(searchHotlineGroups(result.primary,'missing-service').length,0);
});
test('dialer links preserve the existing phone normalization', () => {
 assert.equal(hotlineDialUrl('+63 (000) 000-0000'),'tel:+630000000000');
});
