// =========================================================================
// SYNTAXIS DETERMINISTIC SYNTAX SUGGESTION ENGINE (v2.0 Reliability Release)
// Grounded in:
//   - Stanley E. Porter, Idioms of the Greek New Testament (1992)
//   - Daniel B. Wallace, Greek Grammar Beyond the Basics (GGBB, 1996)
//   - Andreas J. Köstenberger, Benjamin L. Merkle, Robert L. Plummer,
//     Going Deeper with New Testament Greek (GDNTG)
//   - Constantine R. Campbell, Basics of Verbal Aspect in Biblical Greek (2018)
//   - Steve E. Runge, Discourse Grammar of the Greek New Testament
//
// Return contract for suggestSyntaxForToken(tokens, idx, b, c, v, opts):
//   - Checked (hand-reviewed):  { status: 'checked', mode: 'single', ruleId, primary, alts, disputed, reviewer, textbookRef, rationale }
//   - Rule-based guess (single): { status: 'guess', mode: 'single', ruleId, primary, alts, rationale, textbookRef, counterexamples, diagnosticQuestion }
//   - Rule-based guess (options): { status: 'guess', mode: 'options', ruleId, primary: null, options, alts, rationale, textbookRef, counterexamples, diagnosticQuestion }
//   - No suggestion:             null
// =========================================================================

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SyntaxisEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SYNTAX_TAXONOMY = {
    nominative: {
      label: 'Nominative Case',
      zh: '主格 (Nominative)',
      gdntg: 'Going Deeper, Ch. 2 (Nominative, Vocative & Accusative)',
      ggbb: 'Wallace GGBB, Nominative Case (pp. 36-64)',
      porter: 'Porter, Idioms Ch. 4 §2.1',
      items: [
        { id: 'nom_subject', name: 'Subject Nominative', zh: '主語主格', key: 'Names the grammatical subject performing or experiencing the clause predicate.', gd: 'Ch. 2 (Nominative: Subject)', gg: 'pp. 38-40', porter: 'Ch. 4 §2.1.1' },
        { id: 'nom_predicate', name: 'Predicate Nominative', zh: '謂語主格', key: 'Completes a linking/equative verb (εἰμί, γίνομαι, ὑπάρχω) by asserting identity or quality of the subject.', gd: 'Ch. 2 (Predicate Nominative)', gg: 'pp. 40-48', porter: 'Ch. 4 §2.1.2; Ch. 5 §2.5' },
        { id: 'nom_apposition', name: 'Nominative in Simple Apposition', zh: '同位語主格', key: 'Renames or further defines an adjacent nominative substantive in the same syntactic slot.', gd: 'Ch. 2 (Apposition)', gg: 'pp. 48-49', porter: 'Ch. 4 §2.1' },
        { id: 'nom_appellative', name: 'Nominative of Appellation (Title / Proper Name)', zh: '稱謂主格', key: 'Used as a proper name or title standing independently.', gd: 'Ch. 2 (Nominative of Appellation)', gg: 'pp. 49-50', porter: 'Ch. 4 §2.1.3' },
        { id: 'nom_absolute', name: 'Nominative Absolute (Introductory / Salutation)', zh: '獨立主格（書信起首／標題）', key: 'Forms a nominal clause in greetings, headings, or epistolary prescripts without a finite verb.', gd: 'Ch. 2 (Independent Nominative)', gg: 'pp. 50-51', porter: 'Ch. 4 §2.1.4' },
        { id: 'nom_pendent', name: 'Nominative Pendent (Hanging Nominative)', zh: '懸置主格', key: 'Fronted topic without grammatical integration into the following clause, often resumed by a pronoun.', gd: 'Ch. 2 (Pendent Nominative)', gg: 'pp. 51-53', porter: 'Ch. 4 §2.1.5' },
        { id: 'nom_parenthetic', name: 'Parenthetic Nominative', zh: '插入主格', key: 'Interjected explanatory clause functioning as a parenthesis.', gd: 'Ch. 2 (Independent Nominative)', gg: 'pp. 53-54', porter: 'Ch. 4 §2.1.4' },
        { id: 'nom_vocative', name: 'Nominative for Vocative (Direct Address)', zh: '主格作呼格用', key: 'Nominative form used to address a listener directly.', gd: 'Ch. 2 (Nominative for Vocative)', gg: 'pp. 56-59', porter: 'Ch. 4 §2.1' },
        { id: 'nom_exclamation', name: 'Nominative of Exclamation', zh: '感嘆主格', key: 'Exclamatory outburst without a finite verb.', gd: 'Ch. 2 (Independent Nominative)', gg: 'pp. 59-60', porter: 'Ch. 4 §2.1.4' }
      ]
    },
    vocative: {
      label: 'Vocative Case',
      zh: '呼格 (Vocative)',
      gdntg: 'Going Deeper, Ch. 2 (Vocative Case)',
      ggbb: 'Wallace GGBB, Vocative Case (pp. 65-71)',
      porter: 'Porter, Idioms Ch. 4 §2.2',
      items: [
        { id: 'voc_simple', name: 'Simple Address (Vocative)', zh: '單純直接稱呼', key: 'Direct address identifying the addressee without heightened emotional marker.', gd: 'Ch. 2 (Vocative: Simple Address)', gg: 'pp. 67-68', porter: 'Ch. 4 §2.2' },
        { id: 'voc_emphatic', name: 'Emphatic Address (with ὦ)', zh: '強調呼格', key: 'Direct address heightened by ὦ or strong emotional emphasis.', gd: 'Ch. 2 (Vocative: Emphatic Address)', gg: 'pp. 68-70', porter: 'Ch. 4 §2.2' },
        { id: 'voc_exclamation', name: 'Vocative of Exclamation', zh: '感嘆呼格', key: 'Exclamatory expression of awe, grief, or amazement.', gd: 'Ch. 2 (Vocative)', gg: 'pp. 70-71', porter: 'Ch. 4 §2.2' }
      ]
    },
    genitive: {
      label: 'Genitive Case',
      zh: '屬格 (Genitive)',
      gdntg: 'Going Deeper, Ch. 3 (Genitive Case)',
      ggbb: 'Wallace GGBB, Genitive Case (pp. 72-136)',
      porter: 'Porter, Idioms Ch. 4 §2.4',
      items: [
        { id: 'gen_descriptive', name: 'Descriptive Genitive', zh: '描述性屬格', key: 'Broadly restricts or characterizes the head noun ("characterized by" / "of").', gd: 'Ch. 3 (Descriptive Genitive)', gg: 'pp. 79-81', porter: 'Ch. 4 §2.4.1' },
        { id: 'gen_possessive', name: 'Possessive Genitive', zh: '所有格屬格', key: 'Indicates ownership or belonging ("belonging to").', gd: 'Ch. 3 (Possessive Genitive)', gg: 'pp. 81-83', porter: 'Ch. 4 §2.4.3' },
        { id: 'gen_relationship', name: 'Genitive of Relationship', zh: '關係屬格', key: 'Denotes familial or social relationship (son of, servant of, apostle of).', gd: 'Ch. 3 (Genitive of Relationship)', gg: 'pp. 83-84', porter: 'Ch. 4 §2.4.3' },
        { id: 'gen_partitive', name: 'Partitive Genitive (Wholative)', zh: '部分屬格', key: 'Names the whole of which the head word is a part.', gd: 'Ch. 3 (Partitive Genitive)', gg: 'pp. 84-86', porter: 'Ch. 4 §2.4.2' },
        { id: 'gen_attributive', name: 'Attributive Genitive', zh: '定語屬格', key: 'Specifies an innate quality of the head noun like an adjective.', gd: 'Ch. 3 (Attributive Genitive)', gg: 'pp. 86-88', porter: 'Ch. 4 §2.4.1' },
        { id: 'gen_attributed', name: 'Attributed Genitive', zh: '受修飾屬格', key: 'The head noun functions semantically like an adjective modifying the genitive.', gd: 'Ch. 3 (Attributed Genitive)', gg: 'pp. 89-91', porter: 'Ch. 4 §2.4.1' },
        { id: 'gen_content', name: 'Genitive of Content / Material', zh: '內容／材質屬格', key: 'Indicates what something is filled with or composed of.', gd: 'Ch. 3 (Content / Material)', gg: 'pp. 92-94', porter: 'Ch. 4 §2.4.1' },
        { id: 'gen_apposition', name: 'Genitive of Apposition (Epexegetical)', zh: '同位語／解釋性屬格', key: 'Restates or clarifies the head noun ("which is", "namely").', gd: 'Ch. 3 (Genitive of Apposition)', gg: 'pp. 95-100', porter: 'Ch. 4 §2.4.4' },
        { id: 'gen_place', name: 'Genitive of Place / Location', zh: '地點屬格', key: 'Restricts the geographical location or region.', gd: 'Ch. 3 (Genitive of Place)', gg: 'pp. 122-124', porter: 'Ch. 4 §2.4.9' },
        { id: 'gen_time', name: 'Genitive of Time (Kind of Time)', zh: '時間屬格', key: 'Restricts the time frame within which something happens ("during", "by night").', gd: 'Ch. 3 (Genitive of Time)', gg: 'pp. 122-124', porter: 'Ch. 4 §2.4.9' },
        { id: 'gen_source', name: 'Genitive of Source / Origin', zh: '來源屬格', key: 'Indicates the origin or source from which the head noun derives.', gd: 'Ch. 3 (Genitive of Source)', gg: 'pp. 109-110', porter: 'Ch. 4 §2.4.3' },
        { id: 'gen_separation', name: 'Genitive of Separation', zh: '分離屬格', key: 'Indicates removal or distance away from something.', gd: 'Ch. 3 (Genitive of Separation)', gg: 'pp. 107-109', porter: 'Ch. 4 §2.4' },
        { id: 'gen_subjective', name: 'Subjective Genitive', zh: '主語屬格', key: 'Serves as the actor/subject of the verbal idea implicit in the head noun.', gd: 'Ch. 3 (Subjective Genitive)', gg: 'pp. 113-116', porter: 'Ch. 4 §2.4.6' },
        { id: 'gen_objective', name: 'Objective Genitive', zh: '賓語屬格', key: 'Receives the verbal action implicit in the head noun.', gd: 'Ch. 3 (Objective Genitive)', gg: 'pp. 116-119', porter: 'Ch. 4 §2.4.5' },
        { id: 'gen_plenary', name: 'Plenary Genitive (Both Subjective & Objective)', zh: '雙重／全備屬格', key: 'Encompasses both subjective and objective nuances simultaneously.', gd: 'Ch. 3 (Plenary Genitive)', gg: 'pp. 119-121', porter: 'Ch. 4 §2.4.5-6' },
        { id: 'gen_agency', name: 'Genitive of Agency / Means', zh: '施動者／媒介屬格', key: 'Identifies the personal agent or intermediate instrument accomplishing an action.', gd: 'Ch. 3 (Agency / Means)', gg: 'pp. 125-127', porter: 'Ch. 9 §4.5.3, §4.18.2' },
        { id: 'gen_comparison', name: 'Genitive of Comparison', zh: '比較屬格', key: 'Follows a comparative adjective ("than...").', gd: 'Ch. 3 (Genitive of Comparison)', gg: 'pp. 111-112', porter: 'Ch. 4 §2.4.8' },
        { id: 'gen_direct_obj', name: 'Genitive Direct Object (after certain verbs)', zh: '屬格直接賓語', key: 'Completes verbs of sensation, ruling, remembering, or partaking.', gd: 'Ch. 3 (Direct Object)', gg: 'pp. 131-133', porter: 'Ch. 4 §2.4.10' },
        { id: 'gen_prep', name: 'Object of Preposition (Genitive)', zh: '介詞賓語（屬格）', key: 'Governed by a preposition taking the genitive (ἐκ, ἀπό, διά, ὑπό, κατά, περί, etc.).', gd: 'Ch. 3 & Ch. 12 (Prepositions)', gg: 'pp. 134-136, 355-389', porter: 'Ch. 9' },
        { id: 'gen_absolute', name: 'Genitive Absolute (Subject/Participle)', zh: '獨立屬格分詞結構', key: 'Grammatically independent participial clause with its own genitive subject.', gd: 'Ch. 3 & Ch. 10 (Genitive Absolute)', gg: 'pp. 134, 654-655', porter: 'Ch. 10 §2' }
      ]
    },
    dative: {
      label: 'Dative Case',
      zh: '與格 (Dative)',
      gdntg: 'Going Deeper, Ch. 4 (Dative Case)',
      ggbb: 'Wallace GGBB, Dative Case (pp. 137-175)',
      porter: 'Porter, Idioms Ch. 4 §2.5',
      items: [
        { id: 'dat_indirect', name: 'Dative of Indirect Object', zh: '間接賓語與格', key: 'Recipient toward whom a transitive verb is directed ("to", "for").', gd: 'Ch. 4 (Indirect Object)', gg: 'pp. 140-141', porter: 'Ch. 4 §2.5.2' },
        { id: 'dat_advantage', name: 'Dative of Advantage / Disadvantage (Interest)', zh: '利益／不利與格', key: 'Person for whose benefit or detriment an action occurs.', gd: 'Ch. 4 (Advantage / Disadvantage)', gg: 'pp. 142-144', porter: 'Ch. 4 §2.5.2' },
        { id: 'dat_reference', name: 'Dative of Reference / Respect', zh: '參照與格', key: 'Specifies the relation or respect in which an assertion holds.', gd: 'Ch. 4 (Dative of Reference)', gg: 'pp. 144-146', porter: 'Ch. 4 §2.5.1' },
        { id: 'dat_possession', name: 'Dative of Possession', zh: '所有與格', key: 'Used with εἰμί to express ownership.', gd: 'Ch. 4 (Dative of Possession)', gg: 'pp. 149-150', porter: 'Ch. 4 §2.5.1' },
        { id: 'dat_sphere', name: 'Dative of Sphere / Location (Locative)', zh: '範疇／地點與格', key: 'Locates an action physically or metaphorically ("in", "within the sphere of").', gd: 'Ch. 4 (Sphere / Place)', gg: 'pp. 153-155', porter: 'Ch. 4 §2.5.1, §2.5.4' },
        { id: 'dat_time', name: 'Dative of Time (Point of Time)', zh: '時間點與格', key: 'Designates the point or occasion in time when an event occurs.', gd: 'Ch. 4 (Dative of Time)', gg: 'pp. 155-157', porter: 'Ch. 4 §2.5.4' },
        { id: 'dat_association', name: 'Dative of Association / Accompaniment', zh: '伴隨與格', key: 'Indicates person or thing accompanying.', gd: 'Ch. 4 (Association)', gg: 'pp. 159-161', porter: 'Ch. 4 §2.5.1' },
        { id: 'dat_manner', name: 'Dative of Manner', zh: '方式與格', key: 'Describes the manner or attitude in which an action is performed.', gd: 'Ch. 4 (Dative of Manner)', gg: 'pp. 161-162', porter: 'Ch. 4 §2.5.3' },
        { id: 'dat_means', name: 'Instrumental Dative: Means', zh: '工具與格：手段／憑藉', key: 'Identifies the means or instrument used to accomplish an action ("by means of").', gd: 'Ch. 4 (Dative of Means)', gg: 'pp. 162-163', porter: 'Ch. 4 §2.5.3' },
        { id: 'dat_agency', name: 'Instrumental Dative: Agency', zh: '工具與格：施動者', key: 'Identifies the personal agent performing a passive verb (rare without ὑπό).', gd: 'Ch. 4 (Dative of Agency)', gg: 'pp. 163-166', porter: 'Ch. 4 §2.5.3' },
        { id: 'dat_cause', name: 'Dative of Cause', zh: '原因與格', key: 'Expresses the basis or cause of an action ("because of").', gd: 'Ch. 4 (Dative of Cause)', gg: 'pp. 166-167', porter: 'Ch. 4 §2.5.3' },
        { id: 'dat_direct_obj', name: 'Dative Direct Object', zh: '與格直接賓語', key: 'Completes verbs that govern the dative (πιστεύω, ἀκολουθέω, δουλεύω, προσκυνέω, etc.).', gd: 'Ch. 4 (Direct Object)', gg: 'pp. 171-172', porter: 'Ch. 4 §2.5.5' },
        { id: 'dat_apposition', name: 'Dative of Simple Apposition', zh: '同位語與格', key: 'Renames or further defines a preceding dative substantive.', gd: 'Ch. 4 (Dative of Apposition)', gg: 'pp. 173', porter: 'Ch. 4 §2.5' },
        { id: 'dat_prep', name: 'Object of Preposition (Dative)', zh: '介詞賓語（與格）', key: 'Governed by a dative preposition (ἐν, σύν, ἐπί, παρά, πρός).', gd: 'Ch. 4 & Ch. 12 (Prepositions)', gg: 'pp. 173-175, 355-389', porter: 'Ch. 9 §4.8' }
      ]
    },
    accusative: {
      label: 'Accusative Case',
      zh: '賓格 (Accusative)',
      gdntg: 'Going Deeper, Ch. 2 (Accusative Case)',
      ggbb: 'Wallace GGBB, Accusative Case (pp. 176-205)',
      porter: 'Porter, Idioms Ch. 4 §2.3',
      items: [
        { id: 'acc_direct', name: 'Accusative Direct Object', zh: '直接賓語賓格', key: 'Direct complement receiving or limiting the action of a transitive verb.', gd: 'Ch. 2 (Direct Object)', gg: 'pp. 179-181', porter: 'Ch. 4 §2.3.1' },
        { id: 'acc_double', name: 'Double Accusative (Person-Thing / Object-Complement)', zh: '雙賓格', key: 'Two accusatives governed by one verb (person-thing or object-complement).', gd: 'Ch. 2 (Double Accusative)', gg: 'pp. 181-189', porter: 'Ch. 4 §2.3.2' },
        { id: 'acc_subject_inf', name: 'Subject of the Infinitive', zh: '不定詞的主語賓格', key: 'Accusative serving as the grammatical subject of an infinitive clause.', gd: 'Ch. 2 & Ch. 11 (Subject of Infinitive)', gg: 'pp. 191-193', porter: 'Ch. 4 §2.3.3; Ch. 11' },
        { id: 'acc_cognate', name: 'Cognate Accusative', zh: '同源賓格', key: 'Accusative noun sharing the same root or semantic domain as its verb.', gd: 'Ch. 2 (Cognate Accusative)', gg: 'pp. 189-191', porter: 'Ch. 4 §2.3' },
        { id: 'acc_extent', name: 'Accusative of Measure (Extent of Time / Space)', zh: '時間／空間延續賓格', key: 'Indicates duration of time or extent of spatial distance.', gd: 'Ch. 2 (Extent of Time/Space)', gg: 'pp. 201-203', porter: 'Ch. 4 §2.3.4' },
        { id: 'acc_manner', name: 'Adverbial Accusative (Manner / Respect)', zh: '副詞性／參照賓格', key: 'Functions adverbially to specify manner, degree, or respect.', gd: 'Ch. 2 (Adverbial / Respect)', gg: 'pp. 200-204', porter: 'Ch. 4 §2.3.5' },
        { id: 'acc_apposition', name: 'Accusative in Simple Apposition', zh: '同位語賓格', key: 'Renames an adjacent accusative substantive.', gd: 'Ch. 2 (Apposition)', gg: 'pp. 198-199', porter: 'Ch. 4 §2.3' },
        { id: 'acc_prep', name: 'Object of Preposition (Accusative)', zh: '介詞賓語（賓格）', key: 'Governed by an accusative preposition (εἰς, κατά, διά, πρός, ἐπί, μετά, etc.).', gd: 'Ch. 2 & Ch. 12 (Prepositions)', gg: 'pp. 204-205, 355-389', porter: 'Ch. 9' }
      ]
    },
    article: {
      label: 'The Article',
      zh: '冠詞 (Article)',
      gdntg: 'Going Deeper, Ch. 5 (The Article & Adjective)',
      ggbb: 'Wallace GGBB, The Article (pp. 206-290)',
      porter: 'Porter, Idioms Ch. 5',
      items: [
        { id: 'art_individual', name: 'Individualizing / Particularizing Article', zh: '個體化／特定冠詞', key: 'Specifies or distinguishes a particular entity in discourse.', gd: 'Ch. 5 (Individualizing Article)', gg: 'pp. 216-217', porter: 'Ch. 5 §1.1' },
        { id: 'art_anaphoric', name: 'Anaphoric Article (Previous Reference)', zh: '回指冠詞', key: 'Points back to an entity already introduced in the preceding context.', gd: 'Ch. 5 (Anaphoric Article)', gg: 'pp. 217-220', porter: 'Ch. 5 §1.1' },
        { id: 'art_par_excellence', name: 'Article Par Excellence', zh: '卓越冠詞', key: 'Marks an entity as preeminent in its class (e.g., ὁ Χριστός).', gd: 'Ch. 5 (Par Excellence)', gg: 'pp. 222-223', porter: 'Ch. 5 §1.1' },
        { id: 'art_monadic', name: 'Monadic Article (One-of-a-Kind)', zh: '唯一冠詞', key: 'Marks a unique, singular entity (e.g., ὁ ἥλιος).', gd: 'Ch. 5 (Monadic Article)', gg: 'pp. 223-224', porter: 'Ch. 5 §1.1' },
        { id: 'art_substantiver', name: 'Substantivizing Article', zh: '名詞化冠詞', key: 'Nominalizes an adjective, participle, infinitive, adverb, or prepositional phrase.', gd: 'Ch. 5 (Substantiver)', gg: 'pp. 231-238', porter: 'Ch. 5 §2.1-2.4' },
        { id: 'art_sharp', name: 'Granville Sharp Construction (TSKS)', zh: '格蘭維爾·夏普規則', key: 'Single article linking two singular personal non-proper nouns joined by καί.', gd: 'Ch. 5 (Granville Sharp)', gg: 'pp. 270-290', porter: 'Ch. 5 §2.6' },
        { id: 'art_possessive', name: 'Article as Possessive Pronoun', zh: '所有格代詞功用冠詞', key: 'Stands in place of a possessive pronoun where ownership is clear from context.', gd: 'Ch. 5 (Possessive Article)', gg: 'pp. 215-216', porter: 'Ch. 5 §1.1' },
        { id: 'art_generic', name: 'Generic / Categorical Article', zh: '類屬冠詞', key: 'Identifies a whole class or category rather than a single individual.', gd: 'Ch. 5 (Generic Article)', gg: 'pp. 227-228', porter: 'Ch. 5 §1.1' }
      ]
    },
    adjective: {
      label: 'Adjectives',
      zh: '形容詞 (Adjective)',
      gdntg: 'Going Deeper, Ch. 5 (The Article & Adjective)',
      ggbb: 'Wallace GGBB, Adjectives (pp. 291-314)',
      porter: 'Porter, Idioms Ch. 6 §1',
      items: [
        { id: 'adj_attributive', name: 'Attributive Adjective', zh: '定語形容詞', key: 'Directly attributes a quality to a head noun within the same nominal group.', gd: 'Ch. 5 (Attributive Position)', gg: 'pp. 305-306', porter: 'Ch. 6 §1.1' },
        { id: 'adj_predicate', name: 'Predicate Adjective', zh: '謂語形容詞', key: 'Predicates/asserts a quality of a noun (anarthrous with an articular noun, or via a linking verb).', gd: 'Ch. 5 (Predicate Position)', gg: 'pp. 306-308', porter: 'Ch. 6 §1.2' },
        { id: 'adj_substantival', name: 'Substantival Adjective', zh: '實詞／名詞性形容詞', key: 'Fills a noun slot independently without an expressed head noun.', gd: 'Ch. 5 (Substantival Use)', gg: 'pp. 294-296', porter: 'Ch. 6 §1.3' },
        { id: 'adj_adverbial', name: 'Adverbial Adjective', zh: '副詞性形容詞', key: 'Modifies the verbal action rather than a noun.', gd: 'Ch. 5 (Adverbial Adjective)', gg: 'pp. 296-297', porter: 'Ch. 6 §1.4' },
        { id: 'adj_comparative', name: 'Comparative / Superlative Adjective', zh: '比較級／最高級形容詞', key: 'Expresses comparison or elative degree.', gd: 'Ch. 5 (Degrees of Comparison)', gg: 'pp. 298-303', porter: 'Ch. 6 §2' }
      ]
    },
    pronoun: {
      label: 'Pronouns',
      zh: '代名詞 (Pronoun)',
      gdntg: 'Going Deeper, Ch. 12 (Pronouns)',
      ggbb: 'Wallace GGBB, Pronouns (pp. 315-354)',
      porter: 'Porter, Idioms Ch. 8',
      items: [
        { id: 'pro_personal', name: 'Personal Pronoun (Regular / Emphatic)', zh: '人稱代詞', key: 'Stands for a person or entity; expressed nominative pronouns often mark topic shift or emphasis.', gd: 'Ch. 12 (Personal Pronouns)', gg: 'pp. 320-324', porter: 'Ch. 8 §2.1' },
        { id: 'pro_relative', name: 'Relative Pronoun (Introduces Relative Clause)', zh: '關係代詞', key: 'Links a dependent relative clause to its referent.', gd: 'Ch. 12 (Relative Pronouns)', gg: 'pp. 335-343', porter: 'Ch. 8 §2.4; Ch. 15' },
        { id: 'pro_demonstrative', name: 'Demonstrative Pronoun / Adjective (Near/Far)', zh: '指示代詞', key: 'Points to a near (οὗτος) or remote (ἐκεῖνος) referent in discourse.', gd: 'Ch. 12 (Demonstratives)', gg: 'pp. 325-335', porter: 'Ch. 8 §2.3' },
        { id: 'pro_intensive', name: 'Intensive Pronoun (αὐτός in predicate pos.)', zh: '強調代詞', key: 'Emphasizes identity ("he himself").', gd: 'Ch. 12 (Uses of αὐτός)', gg: 'pp. 348-350', porter: 'Ch. 8 §2.2' },
        { id: 'pro_identical', name: 'Identical Adjective (ὁ αὐτός)', zh: '同一形容詞', key: 'Articular αὐτός in attributive position meaning "the same".', gd: 'Ch. 12 (Uses of αὐτός)', gg: 'pp. 350', porter: 'Ch. 8 §2.2' },
        { id: 'pro_reflexive', name: 'Reflexive / Reciprocal Pronoun', zh: '反身／相互代詞', key: 'Refers back to the clause subject or marks mutual action.', gd: 'Ch. 12 (Reflexive / Reciprocal)', gg: 'pp. 350-352', porter: 'Ch. 8 §2.5-2.6' },
        { id: 'pro_interrogative', name: 'Interrogative / Indefinite Pronoun', zh: '疑問／不定代詞', key: 'Asks a question (τίς) or denotes an unspecified entity (τις).', gd: 'Ch. 12 (Interrogative / Indefinite)', gg: 'pp. 343-348', porter: 'Ch. 8 §2.7-2.8' }
      ]
    },
    preposition: {
      label: 'Prepositions',
      zh: '介詞 (Preposition)',
      gdntg: 'Going Deeper, Ch. 12 (Prepositions)',
      ggbb: 'Wallace GGBB, Prepositions (pp. 355-389)',
      porter: 'Porter, Idioms Ch. 9',
      items: [
        { id: 'prep_spatial', name: 'Spatial / Locative Preposition', zh: '空間／方位介詞', key: 'Marks physical or metaphorical location, motion into, or motion out of.', gd: 'Ch. 12 (Prepositions)', gg: 'pp. 357-385', porter: 'Ch. 9 §4' },
        { id: 'prep_temporal', name: 'Temporal Preposition', zh: '時間介詞', key: 'Marks time frame or sequence ("before", "after", "during", "until").', gd: 'Ch. 12 (Prepositions)', gg: 'pp. 357-385', porter: 'Ch. 9 §4' },
        { id: 'prep_means', name: 'Instrumental / Agency Preposition (ἐν, διά, ὑπό)', zh: '工具／媒介／施動介詞', key: 'Marks instrument (ἐν), intermediate agency (διά + gen), or ultimate agency (ὑπό + gen).', gd: 'Ch. 12 (Prepositions: Agency/Means)', gg: 'pp. 368-375', porter: 'Ch. 9 §4.5.3, §4.8.5, §4.18.2' },
        { id: 'prep_purpose', name: 'Purpose / Goal / Result Preposition (εἰς, πρός)', zh: '目的／目標介詞', key: 'Points toward an intended goal, direction, or result.', gd: 'Ch. 12 (Prepositions: εἰς)', gg: 'pp. 369-371', porter: 'Ch. 9 §4.6' },
        { id: 'prep_standard', name: 'Standard / Accordance Preposition (κατά + acc)', zh: '標準／按著介詞', key: 'Indicates conformity to a norm or standard ("according to").', gd: 'Ch. 12 (Prepositions: κατά)', gg: 'pp. 377', porter: 'Ch. 9 §4.10' },
        { id: 'prep_causal', name: 'Causal / Reason Preposition (διά + acc, ἐπί)', zh: '原因介詞', key: 'Indicates ground or reason ("because of", "on account of").', gd: 'Ch. 12 (Prepositions: διά)', gg: 'pp. 368-369', porter: 'Ch. 9 §4.5' },
        { id: 'prep_advantage', name: 'Representation / Advantage (ὑπέρ + gen)', zh: '代表／益處介詞', key: 'Denotes representation, substitution, or benefit ("on behalf of").', gd: 'Ch. 12 (Prepositions: ὑπέρ)', gg: 'pp. 383-389', porter: 'Ch. 9 §4.17' }
      ]
    },
    conjunction: {
      label: 'Conjunctions, Adverbs & Particles',
      zh: '連接詞、副詞與助詞',
      gdntg: 'Going Deeper, Ch. 12 (Conjunctions, Adverbs & Particles) & Ch. 13',
      ggbb: 'Wallace GGBB, Part III: Syntax of the Clause (Conjunctions & Particles)',
      porter: 'Porter, Idioms Ch. 12',
      items: [
        { id: 'conj_connective', name: 'Connective / Copulative Conjunction (καί, τε)', zh: '並列連接詞', key: 'Joins coordinate words, phrases, or clauses ("and").', gd: 'Ch. 12 (Coordinate Conjunctions)', gg: 'Part III: Conjunctions (καί)', porter: 'Ch. 12 §2.17' },
        { id: 'conj_epexegetical', name: 'Epexegetical / Ascensive καί', zh: '解釋性／遞進 καί', key: 'Explains or intensifies the adjacent element ("namely", "even", "also").', gd: 'Ch. 12 (Epexegetical / Ascensive καί)', gg: 'Part III: Conjunctions (καί)', porter: 'Ch. 12 §2.17; Runge p. 272' },
        { id: 'conj_adversative', name: 'Adversative / Developmental (ἀλλά, δέ)', zh: '轉折／推進連接詞', key: 'Marks contrast (ἀλλά) or developmental progression (δέ).', gd: 'Ch. 12 (Adversative / Continuative)', gg: 'Part III: Conjunctions (δέ, ἀλλά)', porter: 'Ch. 12 §2.1, §2.7' },
        { id: 'conj_causal', name: 'Causal / Explanatory (γάρ, ὅτι, διότι)', zh: '原因／解釋連接詞', key: 'Introduces the reason, ground, or explanation ("for", "because").', gd: 'Ch. 12 (Causal / Explanatory)', gg: 'Part III: Conjunctions (γάρ, ὅτι)', porter: 'Ch. 12 §2.5' },
        { id: 'conj_inferential', name: 'Inferential Conjunction (οὖν, ἄρα, διό)', zh: '推論連接詞', key: 'Draws a logical conclusion or resumes the argument ("therefore").', gd: 'Ch. 12 (Inferential)', gg: 'Part III: Conjunctions (οὖν)', porter: 'Ch. 12 §2.26; Runge p. 31' },
        { id: 'conj_purpose', name: 'Subordinating Purpose / Content (ἵνα, ὅπως)', zh: '目的／內容從屬連詞', key: 'Introduces a purpose, result, or content clause with the subjunctive.', gd: 'Ch. 12 & Ch. 13 (ἵνα Clauses)', gg: 'Part III: Clauses (ἵνα)', porter: 'Ch. 14 §2.2' },
        { id: 'conj_conditional', name: 'Conditional Marker (εἰ, ἐάν)', zh: '條件子句引導詞', key: 'Introduces a conditional protasis (1st/2nd class with εἰ; 3rd class with ἐάν + subj).', gd: 'Ch. 13 (Conditional Sentences)', gg: 'Part III: Conditional Sentences', porter: 'Ch. 16' },
        { id: 'conj_content', name: 'Content / Recitative ὅτι', zh: '內容／引語 ὅτι', key: 'Introduces indirect discourse ("that") or direct speech.', gd: 'Ch. 12 & Ch. 13 (ὅτι Clauses)', gg: 'Part III: Conjunctions (ὅτι)', porter: 'Ch. 14 §3; Ch. 17' },
        { id: 'prt_affirmation', name: 'Particle of Affirmation (ἀμήν, ναί, νή)', zh: '肯定／阿們助詞', key: 'Emphatic particle of solemn affirmation or corroboration ("truly", "amen", "yes").', gd: 'Ch. 12 (Particles)', gg: 'Part III: Particles', porter: 'Ch. 12 §2.2, §2.22' },
        { id: 'adv_modifier', name: 'Adverb / Negative Particle (οὐ, μή)', zh: '副詞／否定詞', key: 'Modifies a verb, clause, or phrase; οὐ generally negates indicative, μή non-indicative.', gd: 'Ch. 12 (Adverbs & Negatives)', gg: 'Part III: Negatives & Adverbs', porter: 'Ch. 7; Ch. 19' }
      ]
    },
    verb_indicative: {
      label: 'Indicative Mood & Tenses',
      zh: '直說語氣與時態 (Indicative)',
      gdntg: 'Going Deeper, Ch. 7-9 (Verbal Aspect; Present/Impf/Fut; Aorist/Perf/Plup)',
      ggbb: 'Wallace GGBB, Part II: Indicative Mood & Tense (pp. 494-589)',
      porter: 'Porter, Idioms Ch. 1',
      items: [
        { id: 'ind_pres_prog', name: 'Progressive / Descriptive Present', zh: '進行／描述現在式', key: 'Imperfective aspect: depicts an action in progress.', gd: 'Ch. 8 (Present: Progressive)', gg: 'pp. 518-521', porter: 'Ch. 1 §2.2' },
        { id: 'ind_pres_iter', name: 'Iterative / Customary / Gnomic Present', zh: '反覆／習慣／格言現在式', key: 'Imperfective aspect: repeated habit or general truth.', gd: 'Ch. 8 (Present: Customary / Gnomic)', gg: 'pp. 521-525', porter: 'Ch. 1 §2.2' },
        { id: 'ind_pres_hist', name: 'Historical Present', zh: '歷史現在式', key: 'Vividly portrays a past narrative event (often marking a discourse shift).', gd: 'Ch. 8 (Historical Present)', gg: 'pp. 526-532', porter: 'Ch. 1 §2.2' },
        { id: 'ind_impf_prog', name: 'Progressive / Descriptive Imperfect', zh: '進行／描述未完成式', key: 'Past imperfective action viewed as unfolding or ongoing.', gd: 'Ch. 8 (Imperfect: Progressive)', gg: 'pp. 540-544', porter: 'Ch. 1 §2.3' },
        { id: 'ind_impf_incept', name: 'Inceptive / Iterative / Customary Imperfect', zh: '起始／反覆未完成式', key: 'Marks the beginning or repeated habit in past time.', gd: 'Ch. 8 (Imperfect: Inceptive/Iterative)', gg: 'pp. 544-553', porter: 'Ch. 1 §2.3' },
        { id: 'ind_aor_const', name: 'Constative / Summary Aorist', zh: '總括不定過去式', key: 'Perfective aspect: views the action as a complete whole.', gd: 'Ch. 9 (Constative Aorist)', gg: 'pp. 557-558', porter: 'Ch. 1 §2.1' },
        { id: 'ind_aor_ingr', name: 'Ingressive Aorist', zh: '起始不定過去式', key: 'Focuses on entrance into a state or beginning of an action.', gd: 'Ch. 9 (Ingressive Aorist)', gg: 'pp. 558-559', porter: 'Ch. 1 §2.1' },
        { id: 'ind_aor_cons', name: 'Consummative / Culminative Aorist', zh: '終結不定過去式', key: 'Emphasizes completion or attainment of an action.', gd: 'Ch. 9 (Consummative Aorist)', gg: 'pp. 559-560', porter: 'Ch. 1 §2.1' },
        { id: 'ind_aor_epist', name: 'Epistolary / Gnomic Aorist', zh: '書信／格言不定過去式', key: 'Written from the reader\'s vantage point or states a general truth.', gd: 'Ch. 9 (Epistolary / Gnomic Aorist)', gg: 'pp. 562-563', porter: 'Ch. 1 §2.1' },
        { id: 'ind_fut_pred', name: 'Predictive Future', zh: '預言／預測未來式', key: 'Projects or predicts that an event will occur.', gd: 'Ch. 8 (Predictive Future)', gg: 'pp. 568-569', porter: 'Ch. 1 §2.5' },
        { id: 'ind_fut_imp', name: 'Imperatival / Gnomic Future', zh: '命令／格言未來式', key: 'Expresses a command (esp. OT citations) or expected general occurrence.', gd: 'Ch. 8 (Imperatival Future)', gg: 'pp. 569-571', porter: 'Ch. 19 §2.3' },
        { id: 'ind_perf_int', name: 'Intensive / Stative / Consummative Perfect', zh: '強調狀態／完成結果現在完成式', key: 'Stative aspect: highlights an enduring state resulting from a completed action.', gd: 'Ch. 9 (Perfect Indicative)', gg: 'pp. 573-578', porter: 'Ch. 1 §2.4' },
        { id: 'ind_plup_int', name: 'Intensive / Extensive Pluperfect', zh: '過去完成式', key: 'Past state resulting from an earlier completed action.', gd: 'Ch. 9 (Pluperfect Indicative)', gg: 'pp. 583-586', porter: 'Ch. 1 §2.4' }
      ]
    },
    verb_non_ind: {
      label: 'Subjunctive, Imperative & Optative',
      zh: '假設、命令與祈願語氣',
      gdntg: 'Going Deeper, Ch. 6 (Verbs: Overview, Subjunctives & Imperatives)',
      ggbb: 'Wallace GGBB, Part II: Subjunctive, Optative & Imperative Moods (pp. 461-493)',
      porter: 'Porter, Idioms Ch. 2 §2; Ch. 13',
      items: [
        { id: 'subj_hort', name: 'Hortatory Subjunctive (1st Plural)', zh: '勸勉假設語氣', key: '1st person plural exhortation ("let us...").', gd: 'Ch. 6 (Hortatory Subjunctive)', gg: 'pp. 464-465', porter: 'Ch. 2 §2.2.3; Ch. 13 §1.2' },
        { id: 'subj_delib', name: 'Deliberative Subjunctive', zh: '商議假設語氣', key: 'Asks a real or rhetorical question about what ought to be done.', gd: 'Ch. 6 (Deliberative Subjunctive)', gg: 'pp. 465-466', porter: 'Ch. 2 §2.2.3' },
        { id: 'subj_prohib', name: 'Prohibitive Subjunctive (μή + Aorist Subj)', zh: '禁止假設語氣', key: 'Negated aorist subjunctive serving as a prohibition ("do not...").', gd: 'Ch. 6 (Prohibition)', gg: 'pp. 468-469', porter: 'Ch. 2 §2.2.2; Ch. 13 §1.1.2' },
        { id: 'subj_emph_neg', name: 'Emphatic Negation (οὐ μή + Aorist Subj)', zh: '強烈否定假設語氣', key: 'Double negative οὐ μή with subjunctive expressing strong denial ("by no means", "never").', gd: 'Ch. 6 (Emphatic Negation)', gg: 'pp. 468', porter: 'Ch. 2 §2.2.4; Ch. 19 §2.1' },
        { id: 'subj_purpose', name: 'Subjunctive in Purpose / Result / Content Clause (ἵνα)', zh: '目的／結果／內容子句假設語氣', key: 'Governed by ἵνα or ὅπως to express goal, result, or content.', gd: 'Ch. 6 & Ch. 13 (Subjunctive in Dependent Clauses)', gg: 'pp. 471-476', porter: 'Ch. 14 §2.2' },
        { id: 'subj_cond', name: 'Subjunctive in 3rd Class Condition / Indefinite Clause (ἐάν / ἄν)', zh: '第三類條件／不定子句假設語氣', key: 'Governed by ἐάν, ὅταν, ἕως ἄν, or indefinite relative + ἄν.', gd: 'Ch. 6 & Ch. 13 (3rd Class Condition)', gg: 'pp. 476-479', porter: 'Ch. 16; Ch. 14' },
        { id: 'imp_command', name: 'Imperative of Command', zh: '直接命令語氣', key: 'Direct directive command.', gd: 'Ch. 6 (Imperative of Command)', gg: 'pp. 485-487', porter: 'Ch. 2 §2.1; Ch. 13 §1.1' },
        { id: 'imp_prohib', name: 'Imperative of Prohibition (μή + Present Imp)', zh: '禁止命令語氣', key: 'Negated imperative commanding avoidance or cessation of an action.', gd: 'Ch. 6 (Prohibition)', gg: 'pp. 487-489', porter: 'Ch. 13 §1.1.2' },
        { id: 'imp_entreaty', name: 'Imperative of Entreaty / Request', zh: '懇求命令語氣', key: 'Plea or prayer directed from an inferior to a superior (e.g., to God).', gd: 'Ch. 6 (Entreaty / Request)', gg: 'pp. 487-488', porter: 'Ch. 13 §1.1' },
        { id: 'imp_permissive', name: 'Permissive / Conditional Imperative', zh: '允許／條件命令語氣', key: 'Grants permission ("let him...") or implies a condition.', gd: 'Ch. 6 (Permissive Imperative)', gg: 'pp. 489-490', porter: 'Ch. 13 §1.1' },
        { id: 'opt_voluntative', name: 'Voluntative Optative (Wish / Prayer / Benediction)', zh: '祈願語氣（祝福／禱告）', key: 'Expresses a wish, prayer, or epistolary benediction.', gd: 'Ch. 6 (Optative: Voluntative)', gg: 'pp. 481-483', porter: 'Ch. 2 §2.3; Ch. 13 §1.3' },
        { id: 'opt_potential', name: 'Potential / Deliberative Optative', zh: '可能／商議祈願語氣', key: 'Expresses a conceivable possibility or indirect question.', gd: 'Ch. 6 (Optative)', gg: 'pp. 483-484', porter: 'Ch. 2 §2.3' }
      ]
    },
    participle: {
      label: 'Participles',
      zh: '分詞 (Participle)',
      gdntg: 'Going Deeper, Ch. 10 (Participles)',
      ggbb: 'Wallace GGBB, Part II: The Participle (pp. 612-655)',
      porter: 'Porter, Idioms Ch. 10',
      items: [
        { id: 'ptc_attrib', name: 'Adjectival: Attributive Participle', zh: '形容詞性：定語分詞', key: 'Directly modifies an expressed head noun.', gd: 'Ch. 10 (Attributive Participle)', gg: 'pp. 617-619', porter: 'Ch. 10 §1.1' },
        { id: 'ptc_subst', name: 'Adjectival: Substantival Participle', zh: '形容詞性：名詞化分詞', key: 'Functions independently in a noun slot ("the one who...").', gd: 'Ch. 10 (Substantival Participle)', gg: 'pp. 619-621', porter: 'Ch. 10 §1.2' },
        { id: 'ptc_temporal', name: 'Adverbial: Temporal Participle', zh: '副詞性：時間分詞', key: 'Specifies temporal circumstance relative to the main verb.', gd: 'Ch. 10 (Temporal Participle)', gg: 'pp. 623-625', porter: 'Ch. 10 §5.1' },
        { id: 'ptc_manner', name: 'Adverbial: Participle of Manner', zh: '副詞性：方式分詞', key: 'Describes the manner or attitude accompanying the main verb.', gd: 'Ch. 10 (Participle of Manner)', gg: 'pp. 627-628', porter: 'Ch. 10 §5' },
        { id: 'ptc_means', name: 'Adverbial: Participle of Means', zh: '副詞性：手段分詞', key: 'Indicates the means by which the main verb is accomplished.', gd: 'Ch. 10 (Participle of Means)', gg: 'pp. 628-630', porter: 'Ch. 10 §5.3' },
        { id: 'ptc_cause', name: 'Adverbial: Causal Participle', zh: '副詞性：原因分詞', key: 'Gives the reason or ground for the main verb ("because...").', gd: 'Ch. 10 (Causal Participle)', gg: 'pp. 631-632', porter: 'Ch. 10 §5.2' },
        { id: 'ptc_condition', name: 'Adverbial: Conditional Participle', zh: '副詞性：條件分詞', key: 'Functions as the protasis of a condition ("if...").', gd: 'Ch. 10 (Conditional Participle)', gg: 'pp. 632-634', porter: 'Ch. 10 §5.4' },
        { id: 'ptc_concession', name: 'Adverbial: Concessive Participle', zh: '副詞性：讓步分詞', key: 'Expresses contrast despite the action ("although...").', gd: 'Ch. 10 (Concessive Participle)', gg: 'pp. 634-635', porter: 'Ch. 10 §5.5' },
        { id: 'ptc_purpose', name: 'Adverbial: Participle of Purpose', zh: '副詞性：目的分詞', key: 'Indicates intended goal (often future or present participle after a verb of motion).', gd: 'Ch. 10 (Purpose Participle)', gg: 'pp. 635-637', porter: 'Ch. 10 §5' },
        { id: 'ptc_result', name: 'Adverbial: Participle of Result', zh: '副詞性：結果分詞', key: 'Indicates the outcome of the main verb.', gd: 'Ch. 10 (Result Participle)', gg: 'pp. 637-639', porter: 'Ch. 10 §5' },
        { id: 'ptc_attendant', name: 'Attendant Circumstance Participle', zh: '伴隨情況分詞', key: 'Coordinate action (often aorist participle preceding aorist/imperative verb) sharing the main verb\'s mood.', gd: 'Ch. 10 (Attendant Circumstance)', gg: 'pp. 640-645', porter: 'Campbell Ch. 10' },
        { id: 'ptc_periphrastic', name: 'Periphrastic Participle (with εἰμί)', zh: '迂迴式分詞', key: 'Present or perfect participle combined with finite εἰμί to form one verbal idea.', gd: 'Ch. 10 (Periphrastic Participle)', gg: 'pp. 647-649', porter: 'Porter Glossary; Campbell Ch. 10' },
        { id: 'ptc_imperatival', name: 'Imperatival Participle', zh: '命令分詞', key: 'Functions independently as an exhortation or command.', gd: 'Ch. 10 (Imperatival Participle)', gg: 'pp. 650-652', porter: 'Ch. 10 §2' },
        { id: 'ptc_gen_abs', name: 'Genitive Absolute Participle', zh: '獨立屬格分詞', key: 'Genitive participle with a genitive subject syntactically independent of the main clause.', gd: 'Ch. 10 (Genitive Absolute)', gg: 'pp. 654-655', porter: 'Ch. 10 §2; Runge Ch. 12' }
      ]
    },
    infinitive: {
      label: 'Infinitives',
      zh: '不定詞 (Infinitive)',
      gdntg: 'Going Deeper, Ch. 11 (Infinitives)',
      ggbb: 'Wallace GGBB, Part II: The Infinitive (pp. 587-611)',
      porter: 'Porter, Idioms Ch. 11',
      items: [
        { id: 'inf_purpose', name: 'Adverbial: Infinitive of Purpose (simple, τοῦ, εἰς τό, πρὸς τό)', zh: '副詞性：目的不定詞', key: 'Expresses intended goal ("in order to...").', gd: 'Ch. 11 (Infinitive of Purpose)', gg: 'pp. 590-592', porter: 'Ch. 11 §2' },
        { id: 'inf_result', name: 'Adverbial: Infinitive of Result (ὥστε / simple)', zh: '副詞性：結果不定詞', key: 'Expresses actual or intended consequence ("so as to...").', gd: 'Ch. 11 (Infinitive of Result)', gg: 'pp. 592-594', porter: 'Ch. 11 §2; Ch. 14 §2' },
        { id: 'inf_temporal', name: 'Adverbial: Temporal Infinitive (πρίν, ἐν τῷ, μετὰ τό)', zh: '副詞性：時間不定詞', key: 'Marks antecedent (μετὰ τό), contemporaneous (ἐν τῷ), or subsequent (πρίν / πρὸ τοῦ) time.', gd: 'Ch. 11 (Temporal Infinitive)', gg: 'pp. 594-596', porter: 'Ch. 11 §2' },
        { id: 'inf_cause', name: 'Adverbial: Causal Infinitive (διὰ τό)', zh: '副詞性：原因不定詞', key: 'States the cause ("because...").', gd: 'Ch. 11 (Causal Infinitive)', gg: 'pp. 596-597', porter: 'Ch. 11 §2' },
        { id: 'inf_complementary', name: 'Complementary Infinitive', zh: '補足不定詞', key: 'Completes the verbal idea of a helper verb (δύναμαι, θέλω, ἄρχομαι, μέλλω, etc.).', gd: 'Ch. 11 (Complementary Infinitive)', gg: 'pp. 598-599', porter: 'Ch. 11 §1.2' },
        { id: 'inf_subst_subj', name: 'Substantival: Infinitive as Subject', zh: '名詞性：主語不定詞', key: 'Functions as the subject of an impersonal or equative verb (δεῖ, ἔξεστιν, etc.).', gd: 'Ch. 11 (Subject Infinitive)', gg: 'pp. 600-602', porter: 'Ch. 11 §1.1' },
        { id: 'inf_subst_obj', name: 'Substantival: Direct Object / Indirect Discourse', zh: '名詞性：賓語／間接引語不定詞', key: 'Serves as the direct object of verbs of speaking, thinking, or commanding.', gd: 'Ch. 11 (Object / Indirect Discourse)', gg: 'pp. 603-605', porter: 'Ch. 11 §1.2; Ch. 17' },
        { id: 'inf_epexegetical', name: 'Epexegetical / Appositional Infinitive', zh: '解釋性／同位語不定詞', key: 'Clarifies or defines a preceding noun or adjective.', gd: 'Ch. 11 (Epexegetical / Appositional)', gg: 'pp. 607-609', porter: 'Ch. 11 §1' }
      ]
    }
  };

  const SYNTAX_BY_ID = {};
  for (const [domKey, domObj] of Object.entries(SYNTAX_TAXONOMY)) {
    for (const item of domObj.items) {
      SYNTAX_BY_ID[item.id] = {
        ...item,
        domainKey: domKey,
        domainLabel: domObj.label,
        domainZh: domObj.zh,
        gdntg: domObj.gdntg,
        ggbb: domObj.ggbb,
        porterDomain: domObj.porter
      };
    }
  }

  // =========================================================================
  // HAND-REVIEWED (CHECKED) ENTRIES — Verified against OpenGNT v3.3 indices
  // =========================================================================
  const CURATED_SYNTAX = {
    // 1 Peter 1:1
    '60:1:1:0': { primary: 'nom_absolute', alts: ['nom_appellative'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 49-51; Porter Idioms Ch. 4 §2.1.4', note: 'Epistolary prescript sender standing in a verbless nominal clause.' },
    '60:1:1:1': { primary: 'nom_apposition', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 48-49; GDNTG Ch. 2', note: 'Simple apposition renaming Πέτρος ("Peter, an apostle").' },
    '60:1:1:2': { primary: 'gen_subjective', alts: ['gen_relationship', 'gen_possessive'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 81-84, 113-116; Porter Idioms Ch. 4 §2.4.3, §2.4.6', note: 'Grammarians accept Subjective ("sent by Jesus Christ"), Relationship, or Possessive ("belonging to Jesus Christ").' },
    '60:1:1:3': { primary: 'gen_apposition', alts: ['gen_subjective', 'gen_possessive'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 95-100; Porter Idioms Ch. 4 §2.4.4', note: 'Simple apposition in the genitive with Ἰησοῦ.' },
    '60:1:1:4': { primary: 'adj_substantival', alts: ['dat_indirect', 'adj_attributive'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 294-296, 305-306; Porter Idioms Ch. 6 §1.1', note: 'Either substantival ("to the elect") with παρεπιδήμοις in apposition, or attributive modifying παρεπιδήμοις ("to the elect exiles").' },
    '60:1:1:5': { primary: 'dat_apposition', alts: ['adj_substantival', 'dat_indirect'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 173, 294-296; GDNTG Ch. 4', note: 'Dative of apposition to ἐκλεκτοῖς (or head substantive if ἐκλεκτοῖς is attributive).' },
    '60:1:1:6': { primary: 'gen_descriptive', alts: ['gen_partitive', 'gen_place'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 79-86; Porter Idioms Ch. 4 §2.4.1', note: 'Descriptive or partitive genitive ("exiles of the Dispersion").' },
    '60:1:1:7': { primary: 'gen_place', alts: ['gen_apposition'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 122-124; Porter Idioms Ch. 4 §2.4.9', note: 'Genitive of place locating the Dispersion in Pontus.' },
    '60:1:1:8': { primary: 'gen_place', alts: ['gen_apposition'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 122-124; Porter Idioms Ch. 4 §2.4.9', note: 'Genitive of place locating the Dispersion in Galatia.' },
    '60:1:1:9': { primary: 'gen_place', alts: ['gen_apposition'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 122-124; Porter Idioms Ch. 4 §2.4.9', note: 'Genitive of place locating the Dispersion in Cappadocia.' },
    '60:1:1:10': { primary: 'gen_place', alts: ['gen_apposition'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 122-124; Porter Idioms Ch. 4 §2.4.9', note: 'Genitive of place locating the Dispersion in Asia.' },
    '60:1:1:11': { primary: 'conj_connective', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'GDNTG Ch. 12; Porter Idioms Ch. 12 §2.17', note: 'Coordinate conjunction linking the final province in the list.' },
    '60:1:1:12': { primary: 'gen_place', alts: ['gen_apposition'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 122-124; Porter Idioms Ch. 4 §2.4.9', note: 'Genitive of place locating the Dispersion in Bithynia.' },

    // 1 Peter 1:2
    '60:1:2:0': { primary: 'prep_standard', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB p. 377; Porter Idioms Ch. 9 §4.10', note: 'κατά + accusative expressing standard/accordance ("according to foreknowledge").' },
    '60:1:2:1': { primary: 'acc_prep', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 204-205; GDNTG Ch. 2', note: 'Accusative object of κατά.' },
    '60:1:2:2': { primary: 'gen_subjective', alts: ['gen_possessive'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 113-116; Porter Idioms Ch. 4 §2.4.6', note: 'Subjective genitive: God is the one who foreknows.' },
    '60:1:2:3': { primary: 'gen_apposition', alts: ['gen_subjective'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 95-100; Porter Idioms Ch. 4 §2.4.4', note: 'Simple apposition to θεοῦ ("God the Father").' },
    '60:1:2:4': { primary: 'prep_means', alts: ['prep_spatial'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 372-375; Porter Idioms Ch. 9 §4.8.5', note: 'Instrumental or spherical ἐν ("by means of" or "in the sphere of sanctification").' },
    '60:1:2:5': { primary: 'dat_prep', alts: ['dat_means', 'dat_sphere'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 162-163, 173-175; Porter Idioms Ch. 4 §2.5.3', note: 'Object of ἐν expressing instrumental means or sphere.' },
    '60:1:2:6': { primary: 'gen_subjective', alts: ['gen_agency'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 113-116, 125-127; Porter Idioms Ch. 4 §2.4.6', note: 'Subjective genitive (or genitive of agency): the Spirit carries out the sanctifying.' },
    '60:1:2:7': { primary: 'prep_purpose', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 369-371; Porter Idioms Ch. 9 §4.6', note: 'εἰς + accusative marking goal/purpose.' },
    '60:1:2:8': { primary: 'acc_prep', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 204-205; GDNTG Ch. 2', note: 'Accusative object of εἰς.' },
    '60:1:2:9': { primary: 'conj_connective', alts: ['conj_epexegetical'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'GDNTG Ch. 12; Porter Idioms Ch. 12 §2.17', note: 'Coordinate (or epexegetical) καί linking obedience and sprinkling.' },
    '60:1:2:10': { primary: 'acc_prep', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 204-205; GDNTG Ch. 2', note: 'Second accusative object of εἰς.' },
    '60:1:2:11': { primary: 'gen_objective', alts: ['gen_content'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 92-94, 116-119; Porter Idioms Ch. 4 §2.4.5', note: 'Objective genitive or genitive of content ("sprinkling of/with blood").' },
    '60:1:2:12': { primary: 'gen_possessive', alts: ['gen_objective', 'gen_subjective'], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 81-83, 113-119; Porter Idioms Ch. 4 §2.4.3', note: 'Possessive with αἵματος; commentators also debate whether it governs ὑπακοήν as objective or subjective.' },
    '60:1:2:13': { primary: 'gen_apposition', alts: ['gen_possessive'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 95-100; Porter Idioms Ch. 4 §2.4.4', note: 'Simple apposition with Ἰησοῦ.' },
    '60:1:2:14': { primary: 'nom_subject', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 38-40; Porter Idioms Ch. 4 §2.1.1', note: 'First compound subject of the optative verb πληθυνθείη.' },
    '60:1:2:15': { primary: 'dat_advantage', alts: ['dat_indirect'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 140-144; Porter Idioms Ch. 4 §2.5.2', note: 'Dative of advantage or indirect object ("to/for you").' },
    '60:1:2:16': { primary: 'conj_connective', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'GDNTG Ch. 12; Porter Idioms Ch. 12 §2.17', note: 'Coordinate conjunction joining χάρις and εἰρήνη.' },
    '60:1:2:17': { primary: 'nom_subject', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 38-40; Porter Idioms Ch. 4 §2.1.1', note: 'Second compound subject of πληθυνθείη.' },
    '60:1:2:18': { primary: 'opt_voluntative', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 481-483; Porter Idioms Ch. 2 §2.3, Ch. 13 §1.3', note: 'Voluntative optative in an epistolary benediction ("may grace and peace be multiplied").' },

    // John 1:1 (FIXED index: Θεός is token 13, ἦν is token 14!)
    '43:1:1:2': { primary: 'ind_impf_prog', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 540-544; Porter Idioms Ch. 1 §2.3', note: 'Descriptive imperfect of εἰμί portraying continuous existence in the beginning.' },
    '43:1:1:4': { primary: 'nom_subject', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 38-40; Porter Idioms Ch. 4 §2.1.1', note: 'Articular subject of ἦν.' },
    '43:1:1:13': { primary: 'nom_predicate', alts: [], disputed: true, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 256-269; Porter Idioms Ch. 5 §1.2.1, §2.5', note: 'Pre-verbal anarthrous Predicate Nominative (ὁ λόγος is the articular subject). Note two distinct issues: (1) Colwell observed that definite predicate nouns before a linking verb usually lack the article, but his rule cannot prove definiteness on its own (Porter Idioms Ch. 5 §2.5); (2) the separate argument for a qualitative θεός rests on the anarthrous pre-verbal construction plus Johannine context distinguishing the Word from ὁ θεός (v. 1b) while affirming full divine nature (Wallace GGBB pp. 266-269).' },
    '43:1:1:16': { primary: 'nom_subject', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 42-45; Porter Idioms Ch. 5 §2.5', note: 'Articular subject of ἦν in the third clause (καὶ θεὸς ἦν ὁ λόγος).' },

    // Ephesians 2:8
    '49:2:8:2': { primary: 'dat_means', alts: ['dat_cause'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 162-163; Porter Idioms Ch. 4 §2.5.3', note: 'Instrumental dative of means ("by grace").' },
    '49:2:8:4': { primary: 'ptc_periphrastic', alts: [], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 647-649; Campbell Basics of Verbal Aspect Ch. 10', note: 'Perfect passive participle paired with present indicative ἐστε to form a perfect periphrastic ("you have been saved").' },
    '49:2:8:6': { primary: 'gen_prep', alts: ['gen_agency'], disputed: false, reviewer: 'SYNTAXIS Editorial Review', textbookRef: 'Wallace GGBB pp. 134-136, 368-369; Porter Idioms Ch. 9 §4.5.3', note: 'Genitive object of διά expressing intermediate means ("through faith").' }
  };

  // =========================================================================
  // FULL RMAC DECODER (100% of OpenGNT 1,111 RMAC Tags)
  // =========================================================================
  const POS_MAP = {
    N: 'Noun', V: 'Verb', T: 'Article', A: 'Adjective',
    P: 'Pronoun', R: 'Pronoun', D: 'Pronoun', I: 'Pronoun', X: 'Pronoun',
    F: 'Pronoun', C: 'Pronoun', S: 'Pronoun', K: 'Pronoun', Q: 'Pronoun',
    PREP: 'Preposition', CONJ: 'Conjunction', ADV: 'Adverb',
    PRT: 'Particle', INJ: 'Interjection', HEB: 'Indeclinable (Hebrew)', ARAM: 'Indeclinable (Aramaic)'
  };
  const PRONOUN_SUB = {
    P: 'Personal', R: 'Relative', D: 'Demonstrative', I: 'Interrogative',
    X: 'Indefinite', F: 'Reflexive', C: 'Reciprocal', S: 'Possessive',
    K: 'Correlative', Q: 'Correlative/Interrogative'
  };
  const TENSE_MAP = { P: 'Present', I: 'Imperfect', F: 'Future', A: 'Aorist', R: 'Perfect', L: 'Pluperfect' };
  const VOICE_MAP = { A: 'Active', M: 'Middle', P: 'Passive', E: 'Middle/Passive', D: 'Middle Deponent', O: 'Passive Deponent', N: 'Mid/Pass Deponent', Q: 'Impersonal Active' };
  const MOOD_MAP = { I: 'Indicative', S: 'Subjunctive', O: 'Optative', M: 'Imperative', N: 'Infinitive', P: 'Participle' };
  const CASE_MAP = { N: 'Nominative', G: 'Genitive', D: 'Dative', A: 'Accusative', V: 'Vocative' };
  const NUM_MAP = { S: 'Singular', P: 'Plural' };
  const GEN_MAP = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };
  const PER_MAP = { '1': '1st Person', '2': '2nd Person', '3': '3rd Person' };

  function decodeRMAC(rmac) {
    const res = {
      raw: rmac || '',
      pos: 'Unknown',
      subType: '',
      tense: '-',
      mood: '-',
      voice: '-',
      caseVal: '-',
      gender: '-',
      number: '-',
      person: '-',
      degree: '',
      isProper: false
    };
    if (!rmac) return res;
    const parts = rmac.split('-');
    const p0 = parts[0];
    res.pos = POS_MAP[p0] || p0;
    if (PRONOUN_SUB[p0]) res.subType = PRONOUN_SUB[p0];

    if (parts.includes('P') || parts.includes('L') || parts.includes('T') || parts.includes('PRI') || parts.includes('LI') || parts.includes('OI')) {
      if (p0 === 'N' && parts.length >= 3 && ['P', 'L', 'T'].includes(parts[2])) res.isProper = true;
      if (p0 === 'N' && ['PRI', 'LI', 'OI'].includes(parts[1])) res.isProper = true;
    }
    if (p0 === 'A' && parts.length >= 3) {
      if (parts[2] === 'C') res.degree = 'Comparative';
      else if (parts[2] === 'S') res.degree = 'Superlative';
    }

    if (['PREP', 'CONJ', 'ADV', 'PRT', 'INJ', 'HEB', 'ARAM'].includes(p0)) {
      if (parts[1] === 'N') res.subType = 'Negative';
      else if (parts[1] === 'I') res.subType = 'Interrogative';
      else if (parts[1] === 'C') res.subType = 'Comparative';
      else if (parts[1] === 'S') res.subType = 'Superlative';
      else if (parts[1] === 'K') res.subType = 'Crasis';
      return res;
    }

    if (p0 === 'V' && parts[1]) {
      let tvm = parts[1];
      if (tvm.startsWith('2')) tvm = tvm.slice(1);
      res.tense = TENSE_MAP[tvm[0]] || '-';
      res.voice = VOICE_MAP[tvm[1]] || '-';
      res.mood = MOOD_MAP[tvm[2]] || '-';
      const tail = parts[2] || '';
      if (res.mood === 'Participle' && tail.length >= 3) {
        res.caseVal = CASE_MAP[tail[0]] || '-';
        res.number = NUM_MAP[tail[1]] || '-';
        res.gender = GEN_MAP[tail[2]] || '-';
      } else if (res.mood !== 'Infinitive' && tail.length >= 2) {
        res.person = PER_MAP[tail[0]] || '-';
        res.number = NUM_MAP[tail[1]] || '-';
      }
      return res;
    }

    const code = parts[1] || '';
    if (code) {
      if (['1', '2', '3'].includes(code[0])) {
        res.person = PER_MAP[code[0]] || '-';
        if (p0 === 'S' && code.length >= 4) {
          res.caseVal = CASE_MAP[code[2]] || '-';
          res.number = NUM_MAP[code[3]] || '-';
          res.gender = GEN_MAP[code[4]] || '-';
        } else {
          res.caseVal = CASE_MAP[code[1]] || '-';
          res.number = NUM_MAP[code[2]] || '-';
          res.gender = GEN_MAP[code[3]] || '-';
        }
      } else {
        if (code === 'OI' || code === 'LI' || code === 'PRI') {
          res.subType = 'Indeclinable Proper Noun';
          res.isProper = true;
        } else {
          res.caseVal = CASE_MAP[code[0]] || '-';
          res.number = NUM_MAP[code[1]] || '-';
          res.gender = GEN_MAP[code[2]] || '-';
        }
      }
    }
    return res;
  }

  // =========================================================================
  // CLAUSE-BOUNDARY & HELPER UTILITIES
  // =========================================================================
  const EQUATIVE_LEMMAS = new Set(['εἰμί', 'γίνομαι', 'ὑπάρχω']);
  const POSTPOSITIVE_PARTICLES = new Set(['γάρ', 'δέ', 'οὖν', 'τε', 'μέν', 'ἄν', 'γε', 'δή']);
  const HELPER_INF_VERBS = new Set([
    'δύναμαι', 'θέλω', 'ἄρχομαι', 'ἄρχω', 'μέλλω', 'ὀφείλω',
    'ἐπιθυμέω', 'βούλομαι', 'τολμάω', 'παύω', 'ἐπιχειρέω', 'σπουδάζω', 'ζητέω'
  ]);
  const IMPERSONAL_INF_VERBS = new Set(['δεῖ', 'ἔξεστιν', 'ἔξειμι', 'συμφέρω', 'πρέπω', 'μέλω', 'δοκέω']);
  const AFFIRMATION_LEMMAS = new Set(['ἀμήν', 'ναί', 'νή']);

  function normLemma(tok) {
    return (tok && tok.lemma ? tok.lemma : '').toLowerCase().trim();
  }

  function hasHardPunctAfter(tok) {
    if (!tok || !tok.pmPost) return false;
    return /[\.;··?!]/.test(tok.pmPost);
  }

  function hasAnyPunctAfter(tok) {
    if (!tok || !tok.pmPost) return false;
    return /[,.;··?!—]/.test(tok.pmPost);
  }

  /**
   * Estimate the clause span [start, end] (inclusive) containing tokens[idx].
   * Uses OpenGNT clause IDs when available (excluding raw lemma copies),
   * and respects hard punctuation boundaries.
   */
  function getClauseBounds(tokens, idx) {
    const tok = tokens[idx];
    const hasOpenGntClause = tok && tok.clause && /^c\d+/.test(tok.clause);
    if (hasOpenGntClause) {
      let start = idx;
      let end = idx;
      while (start > 0 && tokens[start - 1].clause === tok.clause) start--;
      while (end + 1 < tokens.length && tokens[end + 1].clause === tok.clause) end++;
      return { start, end };
    }
    let start = idx;
    let end = idx;
    while (start > 0) {
      const prev = tokens[start - 1];
      if (hasHardPunctAfter(prev)) break;
      const pl = normLemma(prev);
      if (['ὅτι', 'ἵνα', 'ὅπως', 'ἐάν', 'εἰ', 'ὥστε', 'διότι', 'ἐπεί', 'ὅταν', 'ἕως'].includes(pl)) {
        // Include the subordinating conjunction in this clause if it precedes idx
        start--;
        break;
      }
      if (['καί', 'ἀλλά', 'δέ'].includes(pl) && hasAnyPunctAfter(tokens[start - 2])) {
        break;
      }
      start--;
    }
    while (end + 1 < tokens.length) {
      if (hasHardPunctAfter(tokens[end])) break;
      const nl = normLemma(tokens[end + 1]);
      if (['ὅτι', 'ἵνα', 'ὅπως', 'ἐάν', 'ὥστε', 'διότι', 'ὅταν', 'ἕως'].includes(nl)) break;
      end++;
    }
    return { start, end };
  }

  /**
   * Find governing preposition for a nominal at idx (allows intervening article,
   * postpositive particle, or attributive adjective/genitive within 3 tokens).
   */
  function findGoverningPrep(tokens, idx, targetCase) {
    const targetTok = tokens[idx];
    const targetNum = targetTok && targetTok.morph ? targetTok.morph.number : '';
    const targetGen = targetTok && targetTok.morph ? targetTok.morph.gender : '';
    const start = Math.max(0, idx - 3);
    for (let i = idx - 1; i >= start; i--) {
      const t = tokens[i];
      if (hasAnyPunctAfter(t)) break;
      const pos = t.morph.pos;
      if (pos === 'Preposition') return t;
      if (pos === 'Article' && t.morph.caseVal === targetCase && (!targetGen || !t.morph.gender || t.morph.gender === targetGen)) continue;
      if (pos === 'Adjective' && t.morph.caseVal === targetCase && (!targetNum || !t.morph.number || t.morph.number === targetNum) && (!targetGen || !t.morph.gender || t.morph.gender === targetGen)) continue;
      if (pos === 'Conjunction' && POSTPOSITIVE_PARTICLES.has(normLemma(t))) continue;
      if (pos === 'Adverb' && i === idx - 1) continue;
      // Allow intervening possessive genitive pronoun/noun inside articular phrase (e.g., ἐν τῇ αὐτοῦ δόξῃ)
      if (t.morph.caseVal === 'Genitive' && i > start && tokens[i - 1].morph.pos === 'Article' && tokens[i - 1].morph.caseVal === targetCase) continue;
      break;
    }
    return null;
  }

  function hasPrecedingArticle(tokens, idx, targetCase) {
    if (idx <= 0) return false;
    for (let i = idx - 1; i >= Math.max(0, idx - 3); i--) {
      const t = tokens[i];
      if (hasAnyPunctAfter(t)) break;
      if (t.morph.pos === 'Article' && t.morph.caseVal === targetCase) return true;
      if (POSTPOSITIVE_PARTICLES.has(normLemma(t))) continue;
      if (t.morph.pos === 'Adjective' && t.morph.caseVal === targetCase) continue;
      if (t.morph.pos === 'Particle' && ['μή', 'οὐ'].includes(normLemma(t))) continue;
      if (t.morph.pos === 'Adverb') continue;
      break;
    }
    return false;
  }

  /**
   * Identify whether the nominative noun/substantive at idx in an equative clause
   * is the Subject or Predicate Nominative using the McGaughy / Wallace / Porter
   * subject-identification hierarchy (Porter Idioms Ch. 5 §2.5; Wallace GGBB pp. 42-46):
   *   1. Demonstrative / Relative / Personal Pronoun
   *   2. Articular substantive
   *   3. Proper name
   */
  function classifyEquativeNominative(tokens, idx, bounds) {
    const clauseToks = [];
    for (let i = bounds.start; i <= bounds.end; i++) {
      clauseToks.push({ i, t: tokens[i] });
    }
    const eqVerb = clauseToks.find(x => x.t.morph.pos === 'Verb' && EQUATIVE_LEMMAS.has(normLemma(x.t)));
    if (!eqVerb) return null;

    // Collect nominative substantive heads in this clause (excluding standalone articles & prepositional objects)
    const nomHeads = [];
    for (const { i, t } of clauseToks) {
      if (t.morph.caseVal !== 'Nominative') continue;
      if (t.morph.pos === 'Article') continue;
      // Skip attributive adjectives modifying an adjacent nominative noun
      if (t.morph.pos === 'Adjective') {
        const adjNext = i + 1 <= bounds.end ? tokens[i + 1] : null;
        const adjPrev = i - 1 >= bounds.start ? tokens[i - 1] : null;
        if ((adjNext && adjNext.morph.pos === 'Noun' && adjNext.morph.caseVal === 'Nominative') ||
            (adjPrev && adjPrev.morph.pos === 'Noun' && adjPrev.morph.caseVal === 'Nominative')) {
          continue;
        }
      }
      if (['Noun', 'Pronoun', 'Adjective'].includes(t.morph.pos) || t.morph.mood === 'Participle') {
        const isPron = t.morph.pos === 'Pronoun' && ['Demonstrative', 'Relative', 'Personal'].includes(t.morph.subType);
        const isArt = hasPrecedingArticle(tokens, i, 'Nominative');
        const isProp = Boolean(t.morph.isProper);
        const priority = isPron ? 3 : (isArt ? 2 : (isProp ? 1 : 0));
        nomHeads.push({ i, t, isPron, isArt, isProp, priority });
      }
    }

    if (nomHeads.length === 1 && nomHeads[0].i === idx) {
      const eqPerson = eqVerb.t.morph.person;
      if ((eqPerson.startsWith('1st') || eqPerson.startsWith('2nd')) && !nomHeads[0].isPron && !nomHeads[0].isArt) {
        return {
          role: 'nom_predicate',
          rationale: `In this equative clause (${eqVerb.t.word}, ${eqPerson} person), the subject is encoded in the verb itself, making the anarthrous nominative ${nomHeads[0].t.word} the Predicate Nominative.`
        };
      }
      return null;
    }
    if (nomHeads.length < 2) return null;
    const me = nomHeads.find(h => h.i === idx);
    if (!me) return null;

    const maxPrio = Math.max(...nomHeads.map(h => h.priority));
    const topHeads = nomHeads.filter(h => h.priority === maxPrio);

    // Clear subject winner by hierarchy (e.g., ὁ Θεὸς ἀγάπη ἐστίν; Θεὸς ἦν ὁ Λόγος)
    if (maxPrio > 0 && topHeads.length === 1) {
      if (topHeads[0].i === idx) {
        return {
          role: 'nom_subject',
          rationale: `In this equative clause (${eqVerb.t.word}), ${me.t.word} ranks highest on the subject hierarchy (${me.isPron ? 'pronoun' : me.isArt ? 'articular substantive' : 'proper name'}), identifying it as the Subject Nominative.`
        };
      }
      return {
        role: 'nom_predicate',
        rationale: `In this equative clause (${eqVerb.t.word}), ${topHeads[0].t.word} is identified as the subject (${topHeads[0].isPron ? 'pronoun' : topHeads[0].isArt ? 'articular' : 'proper name'}), making ${me.t.word} the Predicate Nominative.`
      };
    }

    // Both equally marked (e.g., both articular or both anarthrous): word order / ambiguity
    if (nomHeads[0].i === idx) {
      return { role: 'ambiguous_eq', first: 'nom_subject', second: 'nom_predicate', eqWord: eqVerb.t.word };
    }
    return { role: 'ambiguous_eq', first: 'nom_predicate', second: 'nom_subject', eqWord: eqVerb.t.word };
  }

  // =========================================================================
  // MAIN SUGGESTION ENGINE
  // =========================================================================
  function suggestSyntaxForToken(tokens, idx, b, c, v, opts = {}) {
    if (!tokens || idx < 0 || idx >= tokens.length) return null;

    // 0. Check hand-reviewed (CURATED) entries first unless ignoreCurated is set
    const overrideKey = `${b}:${c}:${v}:${idx}`;
    if (!opts.ignoreCurated && CURATED_SYNTAX[overrideKey]) {
      const ov = CURATED_SYNTAX[overrideKey];
      const prim = SYNTAX_BY_ID[ov.primary];
      if (!prim) return null;
      return {
        status: 'checked',
        mode: 'single',
        ruleId: 'curated_checked',
        primary: prim,
        alts: (ov.alts || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean),
        options: [prim, ...(ov.alts || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean)],
        disputed: Boolean(ov.disputed),
        reviewer: ov.reviewer || 'Editorial Review',
        textbookRef: ov.textbookRef || `${prim.gd}; Wallace ${prim.gg}`,
        rationale: ov.note,
        counterexamples: [],
        diagnosticQuestion: ''
      };
    }

    const tok = tokens[idx];
    const m = tok.morph;
    const prev = idx > 0 ? tokens[idx - 1] : null;
    const prev2 = idx > 1 ? tokens[idx - 2] : null;
    const next = idx + 1 < tokens.length ? tokens[idx + 1] : null;
    const lemma = normLemma(tok);
    const bounds = getClauseBounds(tokens, idx);

    // Optional Phase 4 MACULA clause role data if supplied
    const maculaRole = opts.clauseData && opts.clauseData[String(idx)] ? opts.clauseData[String(idx)].role : '';

    const single = (ruleId, primaryId, altIds, rationale, textbookRef, counterexamples = [], diagnosticQuestion = '') => {
      const prim = SYNTAX_BY_ID[primaryId];
      if (!prim) return null;
      const alts = (altIds || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean);
      return {
        status: 'guess',
        mode: 'single',
        ruleId,
        primary: prim,
        alts,
        options: [prim, ...alts],
        disputed: false,
        textbookRef: textbookRef || `${prim.gd}; Wallace ${prim.gg}; Porter Idioms ${prim.porter || ''}`.trim(),
        rationale,
        counterexamples,
        diagnosticQuestion
      };
    };

    const optionsOnly = (ruleId, optionIds, rationale, textbookRef, diagnosticQuestion, counterexamples = []) => {
      const options = (optionIds || []).map(id => SYNTAX_BY_ID[id]).filter(Boolean);
      if (!options.length) return null;
      return {
        status: 'guess',
        mode: 'options',
        ruleId,
        primary: null,
        alts: options,
        options,
        disputed: false,
        textbookRef,
        rationale,
        counterexamples,
        diagnosticQuestion
      };
    };

    // -----------------------------------------------------------------------
    // 1. VERBS (Moods -> Participles -> Infinitives -> Indicative)
    // -----------------------------------------------------------------------
    if (m.pos === 'Verb') {
      // 1A. SUBJUNCTIVE (Mood Constructions — Phase 3 Priority 1)
      if (m.mood === 'Subjunctive') {
        // Scan backward in the current clause (and across a coordinating ἀλλά/καί inside a ἵνα clause)
        const clauseLeft = tokens.slice(bounds.start, idx);
        const verseLeft = tokens.slice(Math.max(0, idx - 12), idx);

        // Rule 1: οὐ μή Emphatic Negation MUST be tested BEFORE single μή!
        // Look for οὐ followed by μή (adjacent or separated by a postpositive) before this subjunctive
        let hasOuMe = false;
        for (let k = clauseLeft.length - 1; k >= 0; k--) {
          if (normLemma(clauseLeft[k]) === 'μή') {
            for (let j = k - 1; j >= Math.max(0, k - 2); j--) {
              const jl = normLemma(clauseLeft[j]);
              if (jl === 'οὐ' || jl === 'οὐδέ') { hasOuMe = true; break; }
              if (!POSTPOSITIVE_PARTICLES.has(jl)) break;
            }
          }
          if (hasOuMe) break;
        }
        if (hasOuMe) {
          return single(
            'subj_ou_me_emphatic',
            'subj_emph_neg',
            [],
            'Double negative οὐ μή with the subjunctive expresses emphatic negation ("by no means", "certainly not").',
            'Porter, Idioms Ch. 2 §2.2.4 & Ch. 19 §2.1; Wallace GGBB p. 468; GDNTG Ch. 6',
            ['Some grammarians note stylistic/LXX formulaic usage in sayings of Jesus (Porter Ch. 19 §2.1).']
          );
        }

        // Rule 2: Governing ἵνα or ὅπως across the clause (including compound predicates linked by ἀλλά/καί, e.g., John 3:16 μὴ ἀπόληται ἀλλ᾽ ἔχῃ)
        let hasHina = clauseLeft.some(t => ['ἵνα', 'ὅπως'].includes(normLemma(t)));
        if (!hasHina) {
          // Check across an immediate coordinating ἀλλά/καί/μηδέ within the same sentence (no hard punctuation)
          for (let i = idx - 1; i >= Math.max(0, idx - 12); i--) {
            if (hasHardPunctAfter(tokens[i])) break;
            const il = normLemma(tokens[i]);
            if (['ἵνα', 'ὅπως'].includes(il)) { hasHina = true; break; }
          }
        }
        if (hasHina) {
          return single(
            'subj_hina_clause',
            'subj_purpose',
            [],
            'Subjunctive governed by ἵνα/ὅπως in this clause, expressing purpose, result, or content (even when negated by μή).',
            'Porter, Idioms Ch. 14 §2.2; Wallace GGBB pp. 471-476; GDNTG Ch. 6 & Ch. 13',
            ['Distinguish purpose ("in order that"), result ("with the result that", e.g., John 9:2), and content ("that", e.g., Phil 2:2) from the main verb.']
          );
        }

        // Rule 3: 3rd-class condition / indefinite clause (ἐάν, ὅταν, ἕως ἄν, ὃς ἄν, ἄν)
        const hasCondMarker = clauseLeft.some(t => ['ἐάν', 'ὅταν', 'ἄν', 'ἐπάν', 'ὁσάκις'].includes(normLemma(t))) ||
          (clauseLeft.some(t => normLemma(t) === 'εἰ') && m.mood === 'Subjunctive');
        if (hasCondMarker) {
          return single(
            'subj_cond_indef',
            'subj_cond',
            [],
            'Subjunctive governed by ἐάν, ἄν, or an indefinite/temporal marker (3rd-class condition or indefinite clause).',
            'Porter, Idioms Ch. 16 & Ch. 12 §2.3; Wallace GGBB pp. 476-479; GDNTG Ch. 6 & Ch. 13',
            ['Check whether the clause is a 3rd-class condition (ἐάν), indefinite temporal (ἕως ἄν / ὅταν), or indefinite relative (ὃς ἄν).']
          );
        }

        // Rule 4: Prohibitive Subjunctive (μή / μηδέ / μηκέτι + Aorist Subjunctive, 2nd or 3rd person, not governed by ἵνα/ἐάν/οὐ μή)
        const hasMe = clauseLeft.some(t => ['μή', 'μηδέ', 'μήτε', 'μηκέτι'].includes(normLemma(t)));
        if (hasMe && m.tense === 'Aorist' && (m.person === '2nd Person' || m.person === '3rd Person')) {
          return single(
            'subj_me_prohibition',
            'subj_prohib',
            ['subj_hort'],
            'Negated aorist subjunctive (with μή, not governed by ἵνα or οὐ μή) functioning as a prohibition ("do not...").',
            'Porter, Idioms Ch. 2 §2.2.2 & Ch. 13 §1.1.2; Wallace GGBB pp. 468-469; GDNTG Ch. 6',
            ['In questions (ending in ;), μή + subjunctive may be deliberative (e.g., Mark 12:14); in 3rd person some grammarians call it a negated hortatory/jussive.']
          );
        }

        // Rule 5: 1st Person Plural Subjunctive (Hortatory vs Deliberative)
        if (m.person === '1st Person' && m.number === 'Plural') {
          const isQuestion = tokens.some(t => (t.pmPost || '').includes(';'));
          if (isQuestion) {
            return single(
              'subj_delib_question',
              'subj_delib',
              ['subj_hort'],
              '1st-person plural subjunctive in an interrogative clause (Deliberative Subjunctive: "should we...?").',
              'Porter, Idioms Ch. 2 §2.2.3; Wallace GGBB pp. 465-466; GDNTG Ch. 6',
              ['Moule notes the deliberative is essentially a hortatory turned into a question (Porter Ch. 2 §2.2.3).']
            );
          }
          return single(
            'subj_hortatory_1p',
            'subj_hort',
            ['subj_delib'],
            'Independent 1st-person plural subjunctive expressing exhortation ("let us...").',
            'Porter, Idioms Ch. 2 §2.2.3 & Ch. 13 §1.2; Wallace GGBB pp. 464-465; GDNTG Ch. 6',
            ['Check for a question mark (;) that would signal a deliberative subjunctive instead.']
          );
        }

        // Fallback for remaining subjunctives: options only
        return optionsOnly(
          'subj_ambiguous_options',
          ['subj_purpose', 'subj_cond', 'subj_delib', 'subj_prohib'],
          'Independent or dependent subjunctive whose governing conjunction is outside the immediate clause window.',
          'Porter, Idioms Ch. 2 §2.2; Wallace GGBB pp. 461-479; GDNTG Ch. 6',
          'Is this subjunctive governed by an earlier ἵνα/ἐάν in the sentence, asking a deliberative question, or issuing a prohibition?'
        );
      }

      // 1B. IMPERATIVE
      if (m.mood === 'Imperative') {
        const clauseLeft = tokens.slice(bounds.start, idx);
        const hasMe = clauseLeft.some(t => ['μή', 'μηδέ', 'μήτε', 'μηκέτι'].includes(normLemma(t)));
        if (hasMe) {
          return single(
            'imp_me_prohibition',
            'imp_prohib',
            ['imp_command'],
            'Imperative negated with μή (or μηδέ/μηκέτι): prohibition.',
            'Porter, Idioms Ch. 13 §1.1.2; Wallace GGBB pp. 487-489; GDNTG Ch. 6',
            ['Applies to present imperatives and 3rd-person aorist imperatives (e.g., Matt 6:3).']
          );
        }
        return single(
          'imp_direct_command',
          'imp_command',
          ['imp_entreaty', 'imp_permissive'],
          'Direct imperative expressing a command (or entreaty when addressed to a superior/God).',
          'Porter, Idioms Ch. 2 §2.1 & Ch. 13 §1.1; Wallace GGBB pp. 485-490; GDNTG Ch. 6',
          ['Check speaker-addressee status: commands directed to God in prayer are classified as Entreaty (e.g., Matt 6:11).']
        );
      }

      // 1C. OPTATIVE
      if (m.mood === 'Optative') {
        return single(
          'opt_voluntative_nt',
          'opt_voluntative',
          ['opt_potential'],
          'Optative mood in the NT predominantly expresses a wish, prayer, benediction, or formulaic denial (μὴ γένοιτο).',
          'Porter, Idioms Ch. 2 §2.3 & Ch. 13 §1.3; Wallace GGBB pp. 481-484; GDNTG Ch. 6',
          ['Check for ἄν or indirect questions (especially in Luke-Acts) that signal a Potential or Deliberative Optative.']
        );
      }

      // 1D. PARTICIPLE
      if (m.mood === 'Participle') {
        // Periphrastic: ONLY Present or Perfect participle + finite εἰμί in same clause (Campbell Ch. 10; Porter Glossary)
        const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
        const hasFiniteEimi = clauseToks.some(t =>
          t.morph.pos === 'Verb' &&
          normLemma(t) === 'εἰμί' &&
          t.morph.mood !== 'Participle' &&
          t.morph.mood !== 'Infinitive'
        );
        if ((m.tense === 'Present' || m.tense === 'Perfect') && hasFiniteEimi && !hasPrecedingArticle(tokens, idx, m.caseVal)) {
          const eimiAdjacent = (prev && normLemma(prev) === 'εἰμί') || (next && normLemma(next) === 'εἰμί');
          if (eimiAdjacent) {
            return single(
              'ptc_periphrastic_adj',
              'ptc_periphrastic',
              ['ptc_attrib', 'ptc_temporal'],
              'Anarthrous present/perfect participle directly adjacent to a finite form of εἰμί, forming a periphrastic verbal construction.',
              'Campbell, Basics of Verbal Aspect Ch. 10; Porter, Idioms Glossary (Periphrastic); Wallace GGBB pp. 647-649',
              ['Periphrasis requires no intervening subject or modifier of the auxiliary (Porter Glossary).']
            );
          }
        }

        // Articular participle
        const isArticular = hasPrecedingArticle(tokens, idx, m.caseVal);
        if (isArticular) {
          const nearMatchingNoun =
            (prev && prev.morph.pos === 'Noun' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number) ||
            (prev2 && prev2.morph.pos === 'Noun' && prev2.morph.caseVal === m.caseVal && prev2.morph.number === m.number) ||
            (next && next.morph.pos === 'Noun' && next.morph.caseVal === m.caseVal && next.morph.number === m.number);
          if (nearMatchingNoun) {
            return optionsOnly(
              'ptc_articular_with_noun',
              ['ptc_attrib', 'ptc_subst'],
              'Articular participle near a case-matching noun: could be Attributive (modifying the noun) or Substantival (in apposition).',
              'Porter, Idioms Ch. 10 §1; Wallace GGBB pp. 617-621; GDNTG Ch. 10',
              'Does the participle directly restrict the adjacent noun ("the stone that is living") or stand independently in apposition ("the one who...")?'
            );
          }
          return single(
            'ptc_articular_subst',
            'ptc_subst',
            ['ptc_attrib'],
            'Articular participle with no adjacent matching head noun functions substantivally ("the one who...").',
            'Porter, Idioms Ch. 10 §1.2; Wallace GGBB pp. 619-621; GDNTG Ch. 10',
            ['Verify whether a matching head noun appears earlier in the clause (making it attributive, e.g., 1 Pet 1:7).']
          );
        }

        // Anarthrous Genitive Participle -> check for Genitive Absolute vs Adverbial
        if (m.caseVal === 'Genitive') {
          const hasGenSubject = clauseToks.some((t, localI) =>
            (bounds.start + localI) !== idx &&
            t.morph.caseVal === 'Genitive' &&
            ['Noun', 'Pronoun'].includes(t.morph.pos)
          );
          if (hasGenSubject && !findGoverningPrep(tokens, idx, 'Genitive')) {
            return optionsOnly(
              'ptc_gen_abs_options',
              ['ptc_gen_abs', 'ptc_temporal', 'ptc_attrib'],
              'Anarthrous genitive participle with another genitive substantive in the clause: candidate for Genitive Absolute.',
              'Porter, Idioms Ch. 10 §2; Runge Discourse Grammar Ch. 12; Wallace GGBB pp. 654-655',
              'Is the genitive substantive grammatically independent of the main clause (Genitive Absolute), or does the participle modify a genitive noun inside the main clause?'
            );
          }
        }

        // Anarthrous Adverbial / Adjectival Participle: form alone cannot decide specific adverbial nuance!
        const advOpts = m.tense === 'Aorist'
          ? ['ptc_temporal', 'ptc_attendant', 'ptc_means', 'ptc_cause', 'ptc_manner']
          : ['ptc_temporal', 'ptc_manner', 'ptc_means', 'ptc_cause', 'ptc_attrib'];
        return optionsOnly(
          'ptc_anarthrous_options',
          advOpts,
          'Anarthrous participle: morphology marks it as dependent/circumstantial, but the exact logical relation depends on context.',
          'Porter, Idioms Ch. 10 §5; Runge Discourse Grammar Ch. 12; Wallace GGBB pp. 622-645',
          'How does this participle relate to the main verb: time ("when/after"), means ("by"), cause ("because"), manner, attendant circumstance, or modifying an anarthrous noun?'
        );
      }

      // 1E. INFINITIVE
      if (m.mood === 'Infinitive') {
        const prevL = normLemma(prev);
        const prev2L = normLemma(prev2);
        const clauseLeft = tokens.slice(bounds.start, idx);

        if (clauseLeft.some(t => normLemma(t) === 'ὥστε')) {
          return optionsOnly(
            'inf_hoste_options',
            ['inf_result', 'inf_purpose'],
            'Infinitive governed by ὥστε typically expresses result, though purpose is also attested in Hellenistic Greek.',
            'Porter, Idioms Ch. 11 §2 & Ch. 14 §2; Wallace GGBB pp. 592-594; GDNTG Ch. 11',
            'Does the context emphasize an actual/natural outcome (Result) or an intended goal that may not have occurred (Purpose, cf. Luke 4:29)?'
          );
        }
        if (prevL === 'ὁ' && prev.morph.caseVal === 'Accusative' && (prev2L === 'εἰς' || prev2L === 'πρός')) {
          return optionsOnly(
            'inf_eis_pros_to',
            ['inf_purpose', 'inf_result'],
            'Articular infinitive with εἰς τό / πρὸς τό expresses purpose or result.',
            'Porter, Idioms Ch. 11 §2; Wallace GGBB pp. 590-594; GDNTG Ch. 11',
            'Does the main verb express intentionality (Purpose) or consequence (Result)?'
          );
        }
        if (prevL === 'ὁ' && prev.morph.caseVal === 'Accusative' && prev2L === 'διά') {
          return single(
            'inf_dia_to_cause',
            'inf_cause',
            [],
            'Articular infinitive with διὰ τό expresses cause ("because...").',
            'Porter, Idioms Ch. 11 §2; Wallace GGBB pp. 596-597; GDNTG Ch. 11',
            []
          );
        }
        if ((prevL === 'ὁ' && ((prev2L === 'ἐν' && prev.morph.caseVal === 'Dative') || (prev2L === 'μετά' && prev.morph.caseVal === 'Accusative') || (prev2L === 'πρό' && prev.morph.caseVal === 'Genitive'))) || prevL === 'πρίν') {
          return single(
            'inf_temporal_prep',
            'inf_temporal',
            [],
            'Temporal articular infinitive (ἐν τῷ, μετὰ τό, πρὸ τοῦ) or πρίν + infinitive.',
            'Porter, Idioms Ch. 11 §2; Wallace GGBB pp. 594-596; GDNTG Ch. 11',
            []
          );
        }
        if (prev && prev.morph.pos === 'Article' && prev.morph.caseVal === 'Genitive') {
          return optionsOnly(
            'inf_gen_articular',
            ['inf_purpose', 'inf_epexegetical', 'inf_subst_obj', 'inf_result'],
            'Genitive articular infinitive (τοῦ + infinitive) has several common functions in NT Greek (especially Luke-Acts and Paul).',
            'Porter, Idioms Ch. 11 §1-2 (cf. Luke 1:9); Wallace GGBB pp. 590-609; GDNTG Ch. 11',
            'Does τοῦ + infinitive express purpose ("in order to"), explain a preceding noun/verb (epexegetical), or serve as the object/complement of the main verb?'
          );
        }
        if (prev && prev.morph.pos === 'Article' && prev.morph.caseVal === 'Accusative') {
          return optionsOnly(
            'inf_acc_articular',
            ['inf_subst_obj', 'inf_subst_subj', 'inf_epexegetical'],
            'Articular accusative infinitive (τό + infinitive) functions substantivally.',
            'Porter, Idioms Ch. 11 §1; Wallace GGBB pp. 600-605; GDNTG Ch. 11',
            'Is this articular infinitive the direct object of a transitive verb (e.g., Phil 2:6), subject of an infinitive, or appositional?'
          );
        }
        const nearImpersonal = clauseLeft.some(t => t.morph.pos === 'Verb' && IMPERSONAL_INF_VERBS.has(normLemma(t)));
        if (nearImpersonal) {
          return optionsOnly(
            'inf_impersonal_subj',
            ['inf_subst_subj', 'inf_complementary'],
            'Infinitive paired with an impersonal verb (δεῖ, ἔξεστιν, συμφέρει, etc.): functions as subject or complement.',
            'Porter, Idioms Ch. 11 §1.1; Wallace GGBB pp. 600-602; GDNTG Ch. 11',
            'Does the infinitive supply the grammatical subject ("to X is necessary") or complete the auxiliary verb?'
          );
        }
        const nearHelper = clauseLeft.some(t => t.morph.pos === 'Verb' && HELPER_INF_VERBS.has(normLemma(t)));
        if (nearHelper) {
          return single(
            'inf_helper_complementary',
            'inf_complementary',
            ['inf_subst_obj'],
            'Infinitive completing the verbal idea of a helper/catenative verb (e.g., δύναμαι, θέλω, ἄρχομαι, μέλλω).',
            'Porter, Idioms Ch. 11 §1.2; Wallace GGBB pp. 598-599; GDNTG Ch. 11',
            ['Check whether the infinitive is a direct object rather than a complementary infinitive.']
          );
        }
        return optionsOnly(
          'inf_bare_options',
          ['inf_purpose', 'inf_complementary', 'inf_subst_obj', 'inf_epexegetical'],
          'Bare anarthrous infinitive: determine its role from the governing verb or noun.',
          'Porter, Idioms Ch. 11; Wallace GGBB pp. 587-611; GDNTG Ch. 11',
          'Does this infinitive express purpose ("to..."), complete a helper verb, act as direct object/indirect speech, or explain a noun/adjective (epexegetical)?'
        );
      }

      // 1F. INDICATIVE TENSES (Options-only for sub-categories with >1 common usage; single only for unique Perfect/Pluperfect)
      if (m.mood === 'Indicative') {
        if (m.tense === 'Perfect') {
          return single(
            'ind_perfect_stative',
            'ind_perf_int',
            [],
            'Perfect indicative (stative aspect): highlights an enduring state resulting from a completed action.',
            'Porter, Idioms Ch. 1 §2.4; Wallace GGBB pp. 573-578; GDNTG Ch. 9',
            ['Consider whether lexical meaning favors intensive/stative vs consummative emphasis.']
          );
        }
        if (m.tense === 'Pluperfect') {
          return single(
            'ind_pluperfect_stative',
            'ind_plup_int',
            [],
            'Pluperfect indicative: past state resulting from an earlier completed action.',
            'Porter, Idioms Ch. 1 §2.4; Wallace GGBB pp. 583-586; GDNTG Ch. 9',
            []
          );
        }
        if (m.tense === 'Present') {
          return optionsOnly(
            'ind_present_options',
            ['ind_pres_prog', 'ind_pres_iter', 'ind_pres_hist'],
            'Present indicative (imperfective aspect): morphology alone cannot distinguish Progressive, Customary/Gnomic, and Historical uses.',
            'Porter, Idioms Ch. 1 §2.2; Wallace GGBB pp. 518-532; GDNTG Ch. 8',
            'Is this action unfolding right now (Progressive), a general/habitual truth (Customary/Gnomic), or a vivid past narrative event (Historical)?'
          );
        }
        if (m.tense === 'Imperfect') {
          return optionsOnly(
            'ind_imperfect_options',
            ['ind_impf_prog', 'ind_impf_incept'],
            'Imperfect indicative (past imperfective aspect): check context for Progressive/Descriptive vs Inceptive/Iterative nuance.',
            'Porter, Idioms Ch. 1 §2.3; Wallace GGBB pp. 540-553; GDNTG Ch. 8',
            'Does the imperfect depict an ongoing background state (Progressive/Descriptive) or the start/repetition of a past action (Inceptive/Iterative)?'
          );
        }
        if (m.tense === 'Aorist') {
          return optionsOnly(
            'ind_aorist_options',
            ['ind_aor_const', 'ind_aor_ingr', 'ind_aor_cons', 'ind_aor_epist'],
            'Aorist indicative (perfective aspect): views the action as a complete whole; sub-categories depend on lexical aspect and context.',
            'Porter, Idioms Ch. 1 §2.1; Wallace GGBB pp. 557-563; GDNTG Ch. 9',
            'Does the context view the whole event simply (Constative), stress entering a state (Ingressive), or highlight completion (Consummative)?'
          );
        }
        if (m.tense === 'Future') {
          return optionsOnly(
            'ind_future_options',
            ['ind_fut_pred', 'ind_fut_imp'],
            'Future indicative: usually predictive, but imperatival in commands and OT legal citations.',
            'Porter, Idioms Ch. 1 §2.5 & Ch. 19 §2.3; Wallace GGBB pp. 568-571; GDNTG Ch. 8',
            'Is the speaker predicting a future event (Predictive) or issuing a command/prohibition (Imperatival, esp. with οὐ in OT quotes)?'
          );
        }
      }
      return null;
    }

    // -----------------------------------------------------------------------
    // 2. ARTICLE
    // -----------------------------------------------------------------------
    if (m.pos === 'Article') {
      // Check if article substantivizes a following participle, infinitive, adjective (without noun), prepositional phrase, or indeclinable (e.g., ὁ Ἀμήν in Rev 3:14)
      const next1 = next;
      const next2 = idx + 2 < tokens.length ? tokens[idx + 2] : null;
      const skipNeg = next1 && ['μή', 'οὐ', 'νῦν', 'γάρ', 'δέ'].includes(normLemma(next1)) ? next2 : next1;
      if (skipNeg && (
        skipNeg.morph.mood === 'Infinitive' ||
        skipNeg.morph.pos === 'Preposition' ||
        skipNeg.morph.pos === 'Adverb' ||
        AFFIRMATION_LEMMAS.has(normLemma(skipNeg)) ||
        (skipNeg.morph.mood === 'Participle' && !(next2 && next2.morph.pos === 'Noun' && next2.morph.caseVal === m.caseVal)) ||
        (skipNeg.morph.pos === 'Adjective' && !(next2 && next2.morph.pos === 'Noun' && next2.morph.caseVal === m.caseVal))
      )) {
        return optionsOnly(
          'art_substantiver_check',
          ['art_substantiver', 'art_individual'],
          'Article preceding a participle, infinitive, adjective, adverb, or prepositional phrase often nominalizes it.',
          'Porter, Idioms Ch. 5 §2.1-2.4; Wallace GGBB pp. 231-238; GDNTG Ch. 5',
          'Does this article turn the following word/phrase into a noun ("the one who...", "to be"), or is there an expressed head noun later in the phrase?'
        );
      }
      return optionsOnly(
        'art_discourse_options',
        ['art_individual', 'art_anaphoric', 'art_par_excellence', 'art_generic', 'art_possessive'],
        'The Greek article specifies/particularizes a substantive, but distinguishing Anaphoric, Individualizing, Par Excellence, and Generic uses requires discourse context.',
        'Porter, Idioms Ch. 5 §1.1; Wallace GGBB pp. 216-228; GDNTG Ch. 5',
        'Has this noun been mentioned earlier (Anaphoric), is it a unique/preeminent figure (Monadic/Par Excellence), a whole class (Generic), or a specific individual?'
      );
    }

    // -----------------------------------------------------------------------
    // 3. ADJECTIVES (Fixes Known Problem #4: John 3:16 ζωὴν αἰώνιον)
    // -----------------------------------------------------------------------
    if (m.pos === 'Adjective') {
      if (m.degree === 'Comparative' || m.degree === 'Superlative') {
        return single(
          'adj_degree_comp',
          'adj_comparative',
          ['adj_attributive', 'adj_predicate'],
          `Morphologically marked ${m.degree.toLowerCase()} adjective.`,
          'Porter, Idioms Ch. 6 §2; Wallace GGBB pp. 298-303; GDNTG Ch. 5',
          ['Check whether it functions attributively, predicatively, or substantivally in the clause.']
        );
      }

      const prevNoun = prev && prev.morph.pos === 'Noun' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number ? prev : null;
      const nextNoun = next && next.morph.pos === 'Noun' && next.morph.caseVal === m.caseVal && next.morph.number === m.number ? next : null;
      // Also check chained anarthrous adjectives after a noun (e.g., 1 Pet 2:6 λίθον ἀκρογωνιαῖον ἐκλεκτὸν ἔντιμον)
      const prevAdjChain = prev && prev.morph.pos === 'Adjective' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number;
      const hasAdjArt = prev && prev.morph.pos === 'Article' && prev.morph.caseVal === m.caseVal && prev.morph.number === m.number;

      // Case A: Adjective has its own immediately preceding article AND modifies an adjacent noun (Position 1 or 2 or 3)
      if (hasAdjArt && (nextNoun || (prev2 && prev2.morph.pos === 'Noun' && prev2.morph.caseVal === m.caseVal))) {
        return single(
          'adj_articular_attributive',
          'adj_attributive',
          [],
          'Adjective directly preceded by a matching article with an adjacent head noun (Attributive Position 1, 2, or 3).',
          'Porter, Idioms Ch. 6 §1.1; Wallace GGBB pp. 305-306; GDNTG Ch. 5',
          []
        );
      }

      // Case A2: Coordinated attributive adjective (e.g., ὁ μάρτυς ὁ πιστὸς καὶ ἀληθινός, Rev 3:14)
      if (!hasAdjArt && prev && ['καί', 'ἤ'].includes(normLemma(prev)) && prev2 && prev2.morph.pos === 'Adjective' &&
          prev2.morph.caseVal === m.caseVal && prev2.morph.number === m.number && (!m.gender || !prev2.morph.gender || prev2.morph.gender === m.gender) &&
          hasPrecedingArticle(tokens, idx - 2, m.caseVal)) {
        return single(
          'adj_coord_attributive',
          'adj_attributive',
          [],
          'Adjective coordinated by καί/ἤ with an immediately preceding articular attributive adjective.',
          'Porter, Idioms Ch. 6 §1.1; Wallace GGBB pp. 305-306; GDNTG Ch. 5',
          []
        );
      }

      // Case B: Adjacent noun has an article AND agrees in case/number/gender, adjective does NOT -> Predicate Position
      const nextArtMatches = next && next.morph.pos === 'Article' && next.morph.caseVal === m.caseVal &&
        (!m.number || !next.morph.number || next.morph.number === m.number) &&
        (!m.gender || !next.morph.gender || next.morph.gender === m.gender) &&
        idx + 2 < tokens.length && tokens[idx + 2].morph.pos === 'Noun' && tokens[idx + 2].morph.caseVal === m.caseVal &&
        (!m.gender || !tokens[idx + 2].morph.gender || tokens[idx + 2].morph.gender === m.gender);

      const nounHasArt =
        (prevNoun && (!m.gender || !prev.morph.gender || prev.morph.gender === m.gender) && hasPrecedingArticle(tokens, idx - 1, m.caseVal)) ||
        (nextNoun && (!m.gender || !next.morph.gender || next.morph.gender === m.gender) && hasPrecedingArticle(tokens, idx + 1, m.caseVal)) ||
        nextArtMatches;

      if (((prevNoun && (!m.gender || !prev.morph.gender || prev.morph.gender === m.gender)) ||
           (nextNoun && (!m.gender || !next.morph.gender || next.morph.gender === m.gender)) ||
           nextArtMatches) && nounHasArt && !hasAdjArt) {
        if (['πᾶς', 'ὅλος'].includes(lemma)) {
          return optionsOnly(
            'adj_pas_holos_options',
            ['adj_predicate', 'adj_attributive'],
            'πᾶς and ὅλος regularly stand in predicate position even with an attributive/collective sense ("all the...", "the whole...").',
            'Porter, Idioms Ch. 6 §1.2; Wallace GGBB pp. 307-308; GDNTG Ch. 5',
            'Does πᾶς/ὅλος mean "the whole/all" (predicate position) or "every"?'
          );
        }
        return single(
          'adj_predicate_pos',
          'adj_predicate',
          ['adj_attributive'],
          'Anarthrous adjective paired with an articular noun (Predicate Position).',
          'Porter, Idioms Ch. 6 §1.2; Wallace GGBB pp. 306-308; GDNTG Ch. 5',
          ['Watch for πᾶς/ὅλος and occasional anarthrous modifiers in non-nominative phrases.']
        );
      }

      // Case C: BOTH noun and adjective are anarthrous (Position 4, e.g., John 3:16 ζωὴν αἰώνιον) -> AMBIGUOUS without clause data!
      if (prevNoun || nextNoun || prevAdjChain) {
        return optionsOnly(
          'adj_anarthrous_pair',
          ['adj_attributive', 'adj_predicate'],
          'Both the noun and adjective are anarthrous (Position 4): Greek form alone cannot decide between Attributive and Predicate without clause structure.',
          'Porter, Idioms Ch. 6 §1.1-1.2; Wallace GGBB pp. 306-307; GDNTG Ch. 5',
          'Does the adjective directly qualify the noun inside a single phrase (Attributive, e.g., "eternal life"), or assert a quality about it via a stated/implied linking verb (Predicate)?'
        );
      }

      // Case D: No matching adjacent noun -> Substantival or Predicate (if equative verb in clause)
      const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
      const hasEq = clauseToks.some(t => t.morph.pos === 'Verb' && EQUATIVE_LEMMAS.has(normLemma(t)));
      if (hasEq && m.caseVal === 'Nominative' && !hasAdjArt) {
        return optionsOnly(
          'adj_nom_equative',
          ['adj_predicate', 'adj_substantival'],
          'Anarthrous nominative adjective in a clause with an equative verb: likely Predicate Adjective, or Substantival if standing as subject.',
          'Porter, Idioms Ch. 6 §1.2; Wallace GGBB pp. 306-308; GDNTG Ch. 5',
          'Is this adjective predicated of an expressed/implied subject (Predicate, e.g., "became obedient"), or functioning as a noun itself (Substantival)?'
        );
      }
      if (hasAdjArt) {
        return single(
          'adj_articular_subst',
          'adj_substantival',
          ['adj_attributive'],
          'Articular adjective with no adjacent matching noun functions substantivally.',
          'Porter, Idioms Ch. 6 §1.3; Wallace GGBB pp. 294-296; GDNTG Ch. 5',
          ['Check if a head noun appears earlier or later in the clause.']
        );
      }
      return optionsOnly(
        'adj_standalone_options',
        ['adj_substantival', 'adj_predicate', 'adj_adverbial'],
        'Anarthrous adjective without an adjacent matching noun: check Substantival, Predicate, or Adverbial function.',
        'Porter, Idioms Ch. 6 §1.2-1.4; Wallace GGBB pp. 294-297; GDNTG Ch. 5',
        'Does it stand for a noun ("all things", "the dead"), predicate a quality in a verbless/equative clause, or modify the verb adverbially?'
      );
    }

    // -----------------------------------------------------------------------
    // 4. PRONOUNS
    // -----------------------------------------------------------------------
    if (m.pos === 'Pronoun') {
      if (m.subType === 'Relative') {
        return single('pro_rel_rule', 'pro_relative', [], 'Relative pronoun introducing a dependent relative clause.', 'Porter, Idioms Ch. 8 §2.4 & Ch. 15; Wallace GGBB pp. 335-343; GDNTG Ch. 12');
      }
      if (m.subType === 'Demonstrative') {
        return single('pro_dem_rule', 'pro_demonstrative', [], 'Demonstrative pronoun/adjective marking near (οὗτος) or far (ἐκεῖνος) discourse reference.', 'Porter, Idioms Ch. 8 §2.3; Wallace GGBB pp. 325-335; GDNTG Ch. 12');
      }
      if (m.subType === 'Reflexive' || m.subType === 'Reciprocal') {
        return single('pro_refl_rule', 'pro_reflexive', [], 'Reflexive or reciprocal pronoun referring back to the clause subject or mutual action.', 'Porter, Idioms Ch. 8 §2.5-2.6; Wallace GGBB pp. 350-352; GDNTG Ch. 12');
      }
      if (m.subType === 'Interrogative' || m.subType === 'Indefinite') {
        return single('pro_interr_indef_rule', 'pro_interrogative', [], 'Interrogative (τίς) or indefinite (τις) pronoun.', 'Porter, Idioms Ch. 8 §2.7-2.8; Wallace GGBB pp. 343-348; GDNTG Ch. 12');
      }
      if (lemma === 'αὐτός' && prev && prev.morph.pos === 'Article' && prev.morph.caseVal === m.caseVal) {
        return single('pro_autos_identical', 'pro_identical', ['pro_intensive'], 'Articular αὐτός in attributive position ("the same").', 'Porter, Idioms Ch. 8 §2.2; Wallace GGBB p. 350; GDNTG Ch. 12');
      }
      if (m.subType === 'Personal' || m.subType === 'Possessive') {
        return single(
          'pro_personal_rule',
          'pro_personal',
          ['pro_intensive'],
          'Personal pronoun (also evaluate its case function in the clause).',
          'Porter, Idioms Ch. 8 §2.1; Wallace GGBB pp. 320-324; GDNTG Ch. 12',
          ['Nominative αὐτός may be intensive ("he himself") rather than merely personal.']
        );
      }
      return null;
    }

    // -----------------------------------------------------------------------
    // 5. PREPOSITIONS
    // -----------------------------------------------------------------------
    if (m.pos === 'Preposition') {
      // Determine governed case from next nominal/article/pronoun
      let govCase = '';
      for (let i = idx + 1; i <= Math.min(tokens.length - 1, idx + 3); i++) {
        if (tokens[i].morph.caseVal && tokens[i].morph.caseVal !== '-') {
          govCase = tokens[i].morph.caseVal;
          break;
        }
      }
      if (lemma === 'κατά' && govCase === 'Accusative') {
        return single('prep_kata_acc', 'prep_standard', ['prep_spatial'], 'κατά + accusative standardly expresses accordance/standard ("according to").', 'Porter, Idioms Ch. 9 §4.10; Wallace GGBB p. 377; GDNTG Ch. 12', ['Occasionally spatial ("along/throughout") or distributive.']);
      }
      if (lemma === 'διά' && govCase === 'Accusative') {
        return single('prep_dia_acc', 'prep_causal', [], 'διά + accusative expresses cause/reason ("because of", "on account of").', 'Porter, Idioms Ch. 9 §4.5; Wallace GGBB pp. 368-369; GDNTG Ch. 12');
      }
      if (lemma === 'διά' && govCase === 'Genitive') {
        return single('prep_dia_gen', 'prep_means', ['prep_spatial'], 'διά + genitive expresses intermediate agency or means ("through").', 'Porter, Idioms Ch. 9 §4.5.3; Wallace GGBB pp. 368-369; GDNTG Ch. 12', ['Occasionally spatial ("through a region") or temporal.']);
      }
      if (lemma === 'ὑπό' && govCase === 'Genitive') {
        return single('prep_hypo_gen', 'prep_means', [], 'ὑπό + genitive expresses primary/personal agency ("by").', 'Porter, Idioms Ch. 9 §4.18.2; Wallace GGBB pp. 383-384; GDNTG Ch. 12');
      }
      if (lemma === 'ὑπέρ' && govCase === 'Genitive') {
        return single('prep_hyper_gen', 'prep_advantage', [], 'ὑπέρ + genitive expresses representation or benefit ("on behalf of", "for").', 'Porter, Idioms Ch. 9 §4.17; Wallace GGBB pp. 383-389; GDNTG Ch. 12');
      }
      if (lemma === 'ἐν') {
        return optionsOnly(
          'prep_en_options',
          ['prep_spatial', 'prep_means', 'prep_temporal'],
          'ἐν + dative is polysemous in NT Greek: location/sphere, instrumental means, and temporal frame all depend on context.',
          'Porter, Idioms Ch. 9 §4.8.5; Wallace GGBB pp. 372-375; GDNTG Ch. 12',
          'Does ἐν locate the action in a place/sphere ("in"), mark the instrument ("by/with"), or set a time frame ("during/in")?'
        );
      }
      if (lemma === 'εἰς') {
        return optionsOnly(
          'prep_eis_options',
          ['prep_purpose', 'prep_spatial', 'prep_temporal'],
          'εἰς + accusative marks spatial direction ("into") as well as metaphorical goal/purpose/result ("for", "unto").',
          'Porter, Idioms Ch. 9 §4.6; Wallace GGBB pp. 369-371; GDNTG Ch. 12',
          'Does εἰς denote physical movement into a space (Spatial) or an intended goal/result (Purpose)?'
        );
      }
      return optionsOnly(
        'prep_general_options',
        ['prep_spatial', 'prep_temporal', 'prep_means', 'prep_causal', 'prep_purpose'],
        'Prepositional nuance depends on both the governed case and lexical context.',
        'Porter, Idioms Ch. 9; Wallace GGBB pp. 355-389; GDNTG Ch. 12',
        'Does this preposition express location/direction, time, agency/means, cause, or goal in this clause?'
      );
    }

    // -----------------------------------------------------------------------
    // 6. CONJUNCTIONS, ADVERBS, PARTICLES & AFFIRMATIONS (Fixes Known Problem #5: ἀμήν)
    // -----------------------------------------------------------------------
    if (AFFIRMATION_LEMMAS.has(lemma)) {
      // Counterexample check: Rev 3:14 ὁ Ἀμήν (substantival title with article!)
      if (prev && prev.morph.pos === 'Article') {
        return optionsOnly(
          'prt_amen_substantival',
          ['nom_subject', 'nom_appellative'],
          'Articular ἀμήν functions substantivally (e.g., as a Christological title/subject in Rev 3:14, Porter Idioms Ch. 12 §2.2).',
          'Porter, Idioms Ch. 12 §2.2; Wallace GGBB pp. 49-50',
          'Is this articular Ἀμήν serving as the grammatical Subject of the clause or as a Title/Appellation?'
        );
      }
      return single(
        'prt_affirmation_rule',
        'prt_affirmation',
        [],
        'Emphatic particle of solemn affirmation or corroboration ("truly", "amen", "yes").',
        'Porter, Idioms Ch. 12 §2.2 & §2.22; Wallace GGBB Part III; GDNTG Ch. 12',
        ['When preceded by an article (Rev 3:14 ὁ Ἀμήν), it is used substantivally as a title.']
      );
    }

    if (['Conjunction', 'Adverb', 'Particle', 'Interjection'].includes(m.pos)) {
      if (lemma === 'καί' || lemma === 'τε') {
        return single(
          'conj_kai_connective',
          'conj_connective',
          ['conj_epexegetical'],
          'Coordinate conjunction joining words, phrases, or clauses (check context for ascensive "even/also" or epexegetical "namely").',
          'Porter, Idioms Ch. 12 §2.17; Runge Discourse Grammar p. 272; GDNTG Ch. 12',
          ['Adverbial/ascensive καί ("also/even") occurs frequently before pronouns or emphasized constituents.']
        );
      }
      if (lemma === 'ἀλλά' || lemma === 'δέ') {
        return single('conj_adversative_rule', 'conj_adversative', ['conj_connective'], 'Marks contrast (ἀλλά) or developmental progression (δέ).', 'Porter, Idioms Ch. 12 §2.1, §2.7; GDNTG Ch. 12');
      }
      if (lemma === 'γάρ' || lemma === 'διότι') {
        return single('conj_causal_rule', 'conj_causal', [], 'Explanatory or causal conjunction giving the ground/reason ("for", "because").', 'Porter, Idioms Ch. 12 §2.5; GDNTG Ch. 12');
      }
      if (lemma === 'οὖν' || lemma === 'διό' || lemma === 'ἄρα') {
        return single('conj_inferential_rule', 'conj_inferential', [], 'Inferential conjunction drawing a logical conclusion or resuming the argument ("therefore").', 'Porter, Idioms Ch. 12 §2.26; Runge p. 31; GDNTG Ch. 12');
      }
      if (lemma === 'ἵνα' || lemma === 'ὅπως') {
        return single('conj_hina_rule', 'conj_purpose', [], 'Subordinating conjunction introducing a purpose, result, or content clause.', 'Porter, Idioms Ch. 14 §2.2; GDNTG Ch. 12 & Ch. 13');
      }
      if (lemma === 'εἰ' || lemma === 'ἐάν') {
        return single('conj_cond_rule', 'conj_conditional', [], 'Conditional conjunction introducing the protasis of a conditional sentence.', 'Porter, Idioms Ch. 16; GDNTG Ch. 13');
      }
      if (lemma === 'ὅτι') {
        return optionsOnly(
          'conj_hoti_options',
          ['conj_content', 'conj_causal'],
          'ὅτι commonly introduces either content/indirect speech ("that") or cause ("because").',
          'Porter, Idioms Ch. 14 §3 & Ch. 17; GDNTG Ch. 12-13',
          'Does ὅτι follow a verb of speaking/knowing/perceiving (Content: "that") or give the reason for the preceding claim (Causal: "because")?'
        );
      }
      if (m.pos === 'Particle' || m.subType === 'Negative' || ['οὐ', 'μή', 'ἄν'].includes(lemma)) {
        // Pure negative/contingency particles have no dedicated bucket in the syntax taxonomy -> No suggestion
        return null;
      }
      if (m.pos === 'Adverb') {
        return single('adv_modifier_rule', 'adv_modifier', [], 'Adverbial modifier qualifying a verb, adjective, or clause.', 'Porter, Idioms Ch. 7 §1; Wallace GGBB p. 293; GDNTG Ch. 12');
      }
      if (m.pos === 'Conjunction' && ['ἤ', 'οὐδέ', 'μηδέ'].includes(lemma)) {
        return single('conj_coord_alt_rule', 'conj_connective', [], 'Coordinating disjunctive/negative conjunction linking parallel elements.', 'Porter, Idioms Ch. 12; GDNTG Ch. 12');
      }
      // Other unhandled particles/interjections -> No suggestion
      return null;
    }

    // -----------------------------------------------------------------------
    // 7. NOUNS (by Case)
    // -----------------------------------------------------------------------
    if (m.pos === 'Noun') {
      // 7A. NOMINATIVE (Fixes Known Problem #3: 1 John 4:8 ὁ Θεὸς ἀγάπη ἐστίν)
      if (m.caseVal === 'Nominative') {
        // Optional Phase 4 MACULA override if clause role is available
        if (maculaRole === 'p') {
          return single('nom_macula_pred', 'nom_predicate', ['nom_subject'], 'MACULA syntax tree marks this nominative as the clause Predicate.', 'Porter, Idioms Ch. 4 §2.1.2 & Ch. 5 §2.5; Wallace GGBB pp. 40-48');
        }
        if (maculaRole === 's') {
          return single('nom_macula_subj', 'nom_subject', [], 'MACULA syntax tree marks this nominative as the clause Subject.', 'Porter, Idioms Ch. 4 §2.1.1; Wallace GGBB pp. 38-40');
        }

        // First check equative verb in the current clause!
        const eqResult = classifyEquativeNominative(tokens, idx, bounds);
        if (eqResult) {
          if (eqResult.role === 'nom_subject' || eqResult.role === 'nom_predicate') {
            return single(
              eqResult.role === 'nom_predicate' ? 'nom_equative_predicate' : 'nom_equative_subject',
              eqResult.role,
              [eqResult.role === 'nom_predicate' ? 'nom_subject' : 'nom_predicate'],
              eqResult.rationale,
              'Porter, Idioms Ch. 4 §2.1.2 & Ch. 5 §2.5 (McGaughy); Wallace GGBB pp. 40-48; GDNTG Ch. 2',
              ['When both nominatives are equally definite/indefinite, context and word order must decide.']
            );
          }
          return optionsOnly(
            'nom_equative_ambiguous',
            [eqResult.first, eqResult.second],
            `Both nominatives in this equative clause (${eqResult.eqWord}) have equal grammatical marking.`,
            'Porter, Idioms Ch. 5 §2.5; Wallace GGBB pp. 42-46; GDNTG Ch. 2',
            'Which nominative is the known topic being talked about (Subject) and which asserts identity or quality about it (Predicate Nominative)?'
          );
        }

        // Check if there is NO finite verb in the entire clause (verbless nominal clause / epistolary prescript)
        const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
        const hasFiniteVerb = clauseToks.some(t => t.morph.pos === 'Verb' && ['Indicative', 'Subjunctive', 'Imperative', 'Optative'].includes(t.morph.mood));

        // Adjacent nominative noun (without equative verb, agreeing in gender & number) -> Simple Apposition
        if (prev && prev.morph.pos === 'Noun' && prev.morph.caseVal === 'Nominative' &&
            prev.morph.gender === m.gender && prev.morph.number === m.number && !hasAnyPunctAfter(prev)) {
          return single(
            'nom_adjacent_apposition',
            'nom_apposition',
            ['nom_subject'],
            'Directly follows another nominative noun with no equative verb between them: Simple Apposition.',
            'Wallace GGBB pp. 48-49; GDNTG Ch. 2 (Apposition); Porter, Idioms Ch. 4 §2.1',
            ['Verify that there is no implied linking verb (verbless clause) turning the second noun into a predicate nominative.']
          );
        }

        if (!hasFiniteVerb) {
          return optionsOnly(
            'nom_verbless_clause',
            ['nom_subject', 'nom_predicate', 'nom_absolute'],
            'Nominative in a verbless clause (no finite verb in this clause window).',
            'Porter, Idioms Ch. 4 §2.1.4; Wallace GGBB pp. 50-51; GDNTG Ch. 2',
            'Is this a salutation/heading (Nominative Absolute), the subject of an implied "is", or its predicate nominative?'
          );
        }

        return single(
          'nom_clause_subject',
          'nom_subject',
          ['nom_predicate', 'nom_apposition'],
          'Nominative noun in a finite-verb clause functioning as grammatical Subject.',
          'Porter, Idioms Ch. 4 §2.1.1; Wallace GGBB pp. 38-40; GDNTG Ch. 2',
          ['Check if the verb is an equative/passive calling verb (e.g., καλέω, εὑρίσκω) taking a predicate nominative.']
        );
      }

      // 7B. VOCATIVE
      if (m.caseVal === 'Vocative') {
        if (prev && normLemma(prev) === 'ὦ') {
          return single('voc_emphatic_o', 'voc_emphatic', ['voc_simple'], 'Vocative preceded by ὦ: Emphatic Direct Address.', 'Wallace GGBB pp. 68-70; GDNTG Ch. 2; Porter, Idioms Ch. 4 §2.2');
        }
        return single('voc_simple_rule', 'voc_simple', ['voc_emphatic'], 'Vocative case marking direct address.', 'Wallace GGBB pp. 67-68; GDNTG Ch. 2; Porter, Idioms Ch. 4 §2.2');
      }

      // 7C. GENITIVE
      if (m.caseVal === 'Genitive') {
        const govPrep = findGoverningPrep(tokens, idx, 'Genitive');
        if (govPrep) {
          return single(
            'gen_obj_prep',
            'gen_prep',
            ['gen_source', 'gen_agency'],
            `Genitive object governed by the preposition ${govPrep.word}.`,
            'Wallace GGBB pp. 134-136, 355-389; Porter, Idioms Ch. 9; GDNTG Ch. 3 & Ch. 12',
            ['Check whether the noun is instead a nested adnominal genitive modifying the preposition\'s actual object.']
          );
        }
        if (prev && prev.morph.pos === 'Adjective' && prev.morph.degree === 'Comparative') {
          return single(
            'gen_comparison_comp',
            'gen_comparison',
            [],
            'Genitive immediately following a comparative adjective ("than...").',
            'Wallace GGBB pp. 111-112; Porter, Idioms Ch. 4 §2.4.8; GDNTG Ch. 3'
          );
        }
        // Check for a genitive participle in the same clause (potential Genitive Absolute subject)
        const clauseHasGenPtc = tokens.slice(bounds.start, bounds.end + 1).some(t => t.morph.mood === 'Participle' && t.morph.caseVal === 'Genitive');
        if (clauseHasGenPtc) {
          return optionsOnly(
            'gen_abs_or_adnominal_options',
            ['gen_absolute', 'gen_possessive', 'gen_descriptive', 'gen_subjective'],
            'Genitive noun in the same clause as a genitive participle: check whether it is the subject of a Genitive Absolute or an adnominal genitive.',
            'Porter, Idioms Ch. 10 §2.4; Runge Discourse Grammar p. 194; Wallace GGBB pp. 654-655',
            'Does this genitive noun supply the grammatical subject of the nearby genitive participle (Genitive Absolute), or modify another noun?'
          );
        }
        // Adnominal genitive: form alone CANNOT decide! Show options + diagnostic question (Plan Phase 3)
        return optionsOnly(
          'gen_adnominal_options',
          ['gen_descriptive', 'gen_possessive', 'gen_subjective', 'gen_objective', 'gen_apposition', 'gen_source'],
          'Adnominal genitive (no governing preposition): morphology marks restriction, but the specific semantic category depends on the head noun and context.',
          'Porter, Idioms Ch. 4 §2.4 (esp. §2.4.1-6); Wallace GGBB pp. 79-121; GDNTG Ch. 3',
          'If the head noun implies an action, is this genitive its actor (Subjective) or receiver (Objective)? Otherwise test Possession ("belonging to"), Description ("characterized by"), Source ("from"), or Apposition ("namely").'
        );
      }

      // 7D. DATIVE
      if (m.caseVal === 'Dative') {
        const govPrep = findGoverningPrep(tokens, idx, 'Dative');
        if (govPrep) {
          return single(
            'dat_obj_prep',
            'dat_prep',
            ['dat_sphere', 'dat_means'],
            `Dative object governed by the preposition ${govPrep.word}.`,
            'Wallace GGBB pp. 173-175, 355-389; Porter, Idioms Ch. 9 §4.8; GDNTG Ch. 4 & Ch. 12',
            ['With ἐν, also consider whether the prepositional phrase expresses sphere/location, instrumental means, or time.']
          );
        }
        // Bare dative: form alone cannot distinguish indirect object, advantage, means, sphere, reference, time
        return optionsOnly(
          'dat_bare_options',
          ['dat_indirect', 'dat_advantage', 'dat_means', 'dat_sphere', 'dat_reference', 'dat_direct_obj'],
          'Bare dative (no preposition): form marks grammatical relation, but semantic function requires examining the governing verb and noun.',
          'Porter, Idioms Ch. 4 §2.5; Wallace GGBB pp. 140-172; GDNTG Ch. 4',
          'Is this noun the recipient of a transitive verb (Indirect Object), the instrument ("by means of"), a beneficiary ("for"), a point of time/sphere, or required by a dative-taking verb?'
        );
      }

      // 7E. ACCUSATIVE
      if (m.caseVal === 'Accusative') {
        const govPrep = findGoverningPrep(tokens, idx, 'Accusative');
        if (govPrep) {
          return single(
            'acc_obj_prep',
            'acc_prep',
            [],
            `Accusative object governed by the preposition ${govPrep.word}.`,
            'Wallace GGBB pp. 204-205, 355-389; Porter, Idioms Ch. 9; GDNTG Ch. 2 & Ch. 12',
            []
          );
        }
        const clauseToks = tokens.slice(bounds.start, bounds.end + 1);
        const hasInf = clauseToks.some(t => t.morph.mood === 'Infinitive');
        if (hasInf) {
          return optionsOnly(
            'acc_with_inf_options',
            ['acc_direct', 'acc_subject_inf', 'acc_double'],
            'Bare accusative in a clause containing an infinitive: could be Direct Object of a verb or Subject of the Infinitive.',
            'Porter, Idioms Ch. 4 §2.3.1-3 & Ch. 11; Wallace GGBB pp. 179-193; GDNTG Ch. 2 & Ch. 11',
            'Does this accusative perform the action of the infinitive (Subject of Infinitive) or receive the action of a transitive verb (Direct Object)?'
          );
        }
        return single(
          'acc_direct_obj',
          'acc_direct',
          ['acc_double', 'acc_manner', 'acc_extent'],
          'Bare accusative noun functioning as Direct Object of a transitive verb.',
          'Porter, Idioms Ch. 4 §2.3.1; Wallace GGBB pp. 179-181; GDNTG Ch. 2',
          ['Check for double accusatives (person-thing / object-complement) or extent of time/space with temporal nouns.']
        );
      }

      // Indeclinable proper nouns (e.g., N-PRI, N-LI, N-OI) without clear case -> No suggestion!
      return null;
    }

    // -----------------------------------------------------------------------
    // 8. NO FALLBACK TO nom_subject! Return null ("No suggestion") when unsure.
    // -----------------------------------------------------------------------
    return null;
  }

  return {
    SYNTAX_TAXONOMY,
    SYNTAX_BY_ID,
    CURATED_SYNTAX,
    decodeRMAC,
    getClauseBounds,
    suggestSyntaxForToken
  };
});
