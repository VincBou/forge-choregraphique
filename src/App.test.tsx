import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { STORAGE_KEY } from './lib/project';

describe('App security and editor basics', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('keeps entered HTML as inert input text', () => {
    const { container } = render(<App />);
    const payload = '<img src=x onerror=alert(1)>';
    fireEvent.change(screen.getByRole('textbox', { name: 'Nom du combattant 1' }), { target: { value: payload } });
    expect(screen.getByRole('textbox', { name: 'Nom du combattant 1' })).toHaveValue(payload);
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });

  it('shows movement descriptions on click and hides them when the pointer leaves', () => {
    const { container } = render(<App />);
    expect(container.querySelector('img[src="/resources/icons/foot.svg"]')).toBeInTheDocument();
    expect(container.querySelector('img[src="/resources/icons/hand.svg"]')).toBeInTheDocument();
    const movement = screen.getByRole('button', { name: /Mouvement de pieds :Marche$/ });
    fireEvent.click(movement);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Avancer/);
    const item = container.querySelector('.movement-item');
    if (!item) throw new Error('Movement row was not rendered');
    fireEvent.pointerLeave(item);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('adds another editable choreography line', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une ligne après 1.1' }));
    expect(screen.getByLabelText('Attaquant, ligne 1.2')).toBeInTheDocument();
    expect(screen.getByLabelText('Mouvement de main, ligne 1.2')).toBeInTheDocument();
    expect(screen.getByLabelText('Mouvement de pieds, ligne 1.2')).toBeInTheDocument();
  });

  it('offers movements only from the matching category', () => {
    render(<App />);
    const hand = screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' });
    fireEvent.change(hand, { target: { value: 'quarte' } });
    expect(screen.getByRole('listbox', { name: /Mouvement de main/ })).toHaveTextContent(/Quarte/);
    expect(within(screen.getByRole('listbox', { name: /Mouvement de main/ })).queryByRole('option', { name: 'Marche' })).not.toBeInTheDocument();
    fireEvent.change(hand, { target: { value: '' } });
    fireEvent.change(hand, { target: { value: 'attaq' } });
    expect(within(screen.getByRole('listbox', { name: /Mouvement de main/ })).getByRole('option', { name: 'Attaque' })).toBeInTheDocument();
    fireEvent.change(hand, { target: { value: '' } });

    const feet = screen.getByRole('combobox', { name: 'Mouvement de pieds, ligne 1.1' });
    fireEvent.change(feet, { target: { value: 'm' } });
    expect(screen.getByRole('listbox', { name: /Mouvement de pieds/ })).toHaveTextContent(/Marche/);
    expect(within(screen.getByRole('listbox', { name: /Mouvement de pieds/ })).queryByRole('option', { name: 'Quarte' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('listbox', { name: /Mouvement de pieds/ })).queryByRole('option', { name: 'Supernova' })).not.toBeInTheDocument();
  });

  it('opens the read-only representation view and returns to the same editor draft', () => {
    render(<App />);
    const attacker = screen.getByRole('combobox', { name: 'Attaquant, ligne 1.1' });
    fireEvent.change(attacker, { target: { value: 'Combattant A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vue Représentation' }));
    expect(screen.getByRole('heading', { name: 'Vue Représentation' })).toBeInTheDocument();
    expect(screen.getByText(/Combattant A/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retour à l’éditeur' }));
    expect(screen.getByRole('combobox', { name: 'Attaquant, ligne 1.1' })).toHaveValue('Combattant A');
  });

  it('puts the defender on a separate row within the same timed action in representation', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' }), { target: { value: '10' } });
    const attacker = screen.getByRole('combobox', { name: 'Attaquant, ligne 1.1' });
    fireEvent.change(attacker, { target: { value: 'Combattant A' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' }), { target: { value: 'Prime' } });
    const defender = screen.getByRole('combobox', { name: 'Défenseur facultatif, ligne 1.1' });
    fireEvent.change(defender, { target: { value: 'Combattant B' } });
    const colorPicker = screen.getByLabelText('Couleur de Combattant A');
    const saber = colorPicker.closest('label');
    expect(saber?.querySelector('img')).toHaveAttribute('src', '/resources/icons/lightsaber.svg');
    expect(saber?.querySelector('.fighter-saber-blade')).toHaveStyle({ backgroundColor: '#82A8FC' });
    fireEvent.change(colorPicker, { target: { value: '#33aa55' } });
    expect(saber?.querySelector('.fighter-saber-blade')).toHaveStyle({ backgroundColor: '#33aa55' });
    expect(attacker).toHaveStyle({ color: '#33aa55' });
    expect(defender).toHaveStyle({ color: '#F87171' });
    const fighterName = screen.getByRole('textbox', { name: 'Nom du combattant 1' });
    fireEvent.change(fighterName, { target: { value: 'Alice' } });
    fireEvent.blur(fighterName);
    expect(attacker).toHaveValue('Alice');
    expect(attacker).toHaveStyle({ color: '#33aa55' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' }), { target: { value: 'Seconde' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une ligne après 1.1' }));
    const solo = screen.getByRole('combobox', { name: 'Attaquant, ligne 1.2' });
    fireEvent.change(solo, { target: { value: 'Combattant A libre' } });
    expect(solo.style.color).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Vue Représentation' }));

    const attackerName = screen.getByText('Alice');
    const defenderName = screen.getByText('Combattant B');
    expect(attackerName).toHaveStyle({ color: '#33aa55' });
    expect(defenderName).toHaveStyle({ color: '#F87171' });
    const attack = attackerName.parentElement!;
    const defense = defenderName.parentElement!;
    expect(attack).toHaveTextContent('Alice Prime contre');
    expect(defense).toHaveTextContent('Combattant B qui Seconde');
    expect(attack.nextElementSibling).toBe(defense);
    const soloName = screen.getByText('Combattant A libre');
    expect(soloName.style.color).toBe('');
    expect(soloName.parentElement?.nextElementSibling).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Lancer' }));
    const activeAction = attack.closest('.representation-line');
    expect(activeAction).toHaveClass('is-current');
    expect(activeAction).toContainElement(defense);
  });

  it('guides through all twelve editor zones in order and finishes the tour', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }));
    const steps = ['fighters', 'assistants', 'movements', 'editor', 'project-info', 'phrases', 'times', 'lines', 'autosave', 'import', 'download', 'representation'];

    steps.forEach((target, index) => {
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveTextContent(new RegExp(`Étape ${index + 1} sur 12`, 'i'));
      expect(document.querySelector(`[data-tour="${target}"]`)).toBeInTheDocument();
      if (target === 'representation') expect(dialog).toHaveTextContent(/lecture seule pendant une répétition/i);
      fireEvent.click(within(dialog).getByRole('button', { name: index === steps.length - 1 ? 'Terminer' : 'Suivant' }));
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vue Représentation' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Vue Représentation' })).not.toBeInTheDocument();
  });

  it('imports JSON as inert text only after validating it and confirming replacement', async () => {
    const { defaultDraft, createProjectFile } = await import('./lib/project');
    const project = defaultDraft();
    project.fighters[0].name = '<img src=x onerror=alert(1)>';
    project.fighters[0].color = '#2088cc';
    project.fighters[0].firstName = 'Alice';
    project.fighters[1].licenseNumber = '12345';
    const file = new File([JSON.stringify(createProjectFile(project))], 'projet.json', { type: 'application/json' });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { container } = render(<App />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('JSON import input was not rendered');
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Nom du combattant 1' })).toHaveValue('<img src=x onerror=alert(1)>'));
    expect(screen.getByText('Duel')).toBeInTheDocument();
    expect(screen.getByLabelText(`Couleur de ${project.fighters[0].name}`)).toHaveValue('#2088cc');
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(window.confirm).toHaveBeenCalledOnce();
  });

  it('appends a Kata block after fighter mapping and keeps its actions read-only', async () => {
    const { defaultDraft, createKataBlockFile } = await import('./lib/project');
    const draft = defaultDraft();
    const phrase = draft.sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    phrase.lines[0] = { ...phrase.lines[0], attacker: 'Source A', handMovement: 'Parade', defender: 'Source B' };
    const file = new File([JSON.stringify(createKataBlockFile(phrase, 'Ouverture'))], 'kata.json', { type: 'application/json' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { container } = render(<App />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('JSON import input was not rendered');
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByRole('heading', { name: 'Associer les combattants' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Source A' }), { target: { value: 'Combattant A' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Source B' }), { target: { value: 'Combattant B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la phrase' }));

    expect(await screen.findByRole('heading', { name: /Bloc Kata · Ouverture.*Lecture seule/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Actions du bloc Kata Ouverture')).toHaveTextContent(/Combattant A Parade contre Combattant B/);
    const kataActions = within(screen.getByLabelText('Actions du bloc Kata Ouverture'));
    const kataAttacker = kataActions.getByText('Combattant A');
    expect(kataAttacker).toHaveStyle({ color: '#82A8FC' });
    fireEvent.change(screen.getByLabelText('Couleur de Combattant A'), { target: { value: '#aaff55' } });
    expect(kataAttacker).toHaveStyle({ color: '#aaff55' });
    expect(kataActions.getByText('Combattant B')).toHaveStyle({ color: '#F87171' });
    expect(screen.queryByRole('combobox', { name: 'Attaquant, ligne 2.1' })).not.toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Fin de Bloc Kata · Ouverture' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Prénom du combattant 1' }), { target: { value: 'Alice' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Prénom du combattant 2' }), { target: { value: 'Bob' } });
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByText('Kata')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bloc Kata · Ouverture.*Lecture seule/ })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Prénom du combattant 2' })).toHaveValue('');

    confirm.mockReturnValue(true);
    fireEvent.change(screen.getByRole('textbox', { name: 'Prénom du combattant 2' }), { target: { value: 'Bob' } });
    expect(screen.getByText('Duel')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Bloc Kata/ })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Mouvement de main, ligne 2.1' })).toHaveValue('Parade');
  });

  it('does not replace the project when the JSON structure is invalid', async () => {
    const { defaultDraft, createProjectFile } = await import('./lib/project');
    const fileData = createProjectFile(defaultDraft()) as ReturnType<typeof createProjectFile> & { injected?: string };
    fileData.injected = 'execute this';
    const file = new File([JSON.stringify(fileData)], 'projet.json', { type: 'application/json' });
    const confirm = vi.spyOn(window, 'confirm');
    const { container } = render(<App />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('JSON import input was not rendered');
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByRole('status')).toHaveTextContent(/JSON est invalide/i);
    expect(screen.getByRole('textbox', { name: 'Nom du combattant 1' })).toHaveValue('Combattant A');
    expect(confirm).not.toHaveBeenCalled();
  });

  it('opens the download choices as a disclosure and closes them with Escape', () => {
    render(<App />);
    const download = screen.getByRole('button', { name: /Télécharger le projet/ });
    fireEvent.click(download);
    expect(download).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Texte (.txt)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDF ASL-FFE (.pdf)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Projet Forge Chorégraphique (.json)' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(download).toHaveAttribute('aria-expanded', 'false');
  });

  it('can cancel the tour and highlights the first-line drop zone when the project has no lines', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer la ligne 1.1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }));
    const dialog = screen.getByRole('dialog');
    for (let step = 0; step < 7; step += 1) fireEvent.click(within(dialog).getByRole('button', { name: 'Suivant' }));
    expect(document.querySelector('.empty-phrase[data-tour="lines"]')).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/ajouter la première ligne/i);
  });

  it('completes characteristics in only the comma-delimited segment for both free-detail fields', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' }), { target: { value: 'Attaque' } });
    const details = screen.getByRole('combobox', { name: 'Détail libre, ligne 1.1' });
    fireEvent.change(details, { target: { value: 'dir, ob, après', selectionStart: 3, selectionEnd: 3 } });
    fireEvent.click(screen.getByRole('option', { name: 'directe' }));
    expect(details).toHaveValue('directe, ob, après');

    fireEvent.change(details, { target: { value: 'directe, vert, après', selectionStart: 13, selectionEnd: 13 } });
    fireEvent.click(screen.getByRole('option', { name: 'verticale descendante' }));
    expect(details).toHaveValue('directe, verticale descendante, après');

    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' }), { target: { value: 'Parade' } });
    fireEvent.focus(details);
    expect(screen.queryByRole('listbox', { name: /Détail libre/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'Défenseur facultatif, ligne 1.1' }), { target: { value: 'Combattant B' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' }), { target: { value: 'Estoc' } });
    const reactionDetails = screen.getByRole('combobox', { name: 'Détail de réaction du défenseur, ligne 1.1' });
    fireEvent.change(reactionDetails, { target: { value: 'ligne, des', selectionStart: 10, selectionEnd: 10 } });
    fireEvent.click(screen.getByRole('option', { name: 'dessus' }));
    expect(reactionDetails).toHaveValue('ligne, dessus');
  });

  it('offers target suggestions for eligible attacker and defender movements and clears targets after ineligible changes', () => {
    render(<App />);
    const hand = screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' });
    expect(screen.queryByRole('combobox', { name: 'Cible, ligne 1.1' })).not.toBeInTheDocument();
    fireEvent.change(hand, { target: { value: 'Attaque' } });
    const target = screen.getByRole('combobox', { name: 'Cible, ligne 1.1' });
    fireEvent.focus(target);
    expect(within(screen.getByRole('listbox', { name: /Cible/ })).getByRole('option', { name: 'Zone 1' })).toBeInTheDocument();
    fireEvent.change(target, { target: { value: 'Zone personnalisée' } });
    fireEvent.change(hand, { target: { value: 'Parade' } });
    fireEvent.blur(hand);
    expect(screen.queryByRole('combobox', { name: 'Cible, ligne 1.1' })).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}').sections[0].lines[0].target).toBe('');

    fireEvent.change(screen.getByRole('combobox', { name: 'Défenseur facultatif, ligne 1.1' }), { target: { value: 'Combattant B' } });
    const reaction = screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' });
    fireEvent.change(reaction, { target: { value: 'Riposte' } });
    const defenderTarget = screen.getByRole('combobox', { name: 'Cible de réaction du défenseur, ligne 1.1' });
    fireEvent.change(defenderTarget, { target: { value: 'Zone 2' } });
    fireEvent.change(reaction, { target: { value: 'Parade' } });
    fireEvent.blur(reaction);
    expect(screen.queryByRole('combobox', { name: 'Cible de réaction du défenseur, ligne 1.1' })).not.toBeInTheDocument();
  });

  it('keeps each phrase as one parent group and starts the next at the previous end', () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une ligne après 1.1' }));
    expect(container.querySelectorAll('.phrase-group')).toHaveLength(1);
    expect(container.querySelectorAll('.phrase-rail')).toHaveLength(1);

    const firstEnd = screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' });
    fireEvent.change(firstEnd, { target: { value: '2.5' } });
    fireEvent.blur(firstEnd);
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));

    expect(screen.getByRole('heading', { name: 'Phrase d’armes 2' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' })).toHaveValue(2.5);
    expect(container.querySelectorAll('.phrase-rail')).toHaveLength(2);
  });

  it('adds and reorders choreographic times without counting them as combat duration', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Attaquant, ligne 1.1' }), { target: { value: 'Combattant A' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' }), { target: { value: 'Parade' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' }), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un Temps chorégraphique' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Fin de Temps chorégraphique 1' }), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la première ligne' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Attaquant, ligne 2.1' }), { target: { value: 'Combattant B' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Mouvement de main, ligne 2.1' }), { target: { value: 'Attaque' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' }), { target: { value: '20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Calculer la durée d’opposition' }));
    expect(screen.getByRole('textbox', { name: 'Durée d’opposition' })).toHaveValue('00m:15s');
    fireEvent.click(screen.getByRole('button', { name: 'Monter Temps chorégraphique 1' }));
    expect(screen.getByRole('heading', { name: 'Temps chorégraphique 1' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Fin de Temps chorégraphique 1' })).toHaveValue(5);
    expect(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' })).toHaveValue(15);
    expect(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' })).toHaveValue(20);
  });

  it('saves a free choreographic time description and confirms its deletion even without duration', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un Temps chorégraphique' }));
    const description = screen.getByRole('textbox', { name: 'Description des actions chorégraphiques de Temps chorégraphique 1' });
    fireEvent.change(description, { target: { value: 'Entrée en scène\nPuis salut.' } });

    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}').sections[1].description).toBe('Entrée en scène\nPuis salut.'));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer Temps chorégraphique 1' }));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Sa description sera perdue.'));
    expect(description).toBeInTheDocument();

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer Temps chorégraphique 1' }));
    expect(screen.queryByRole('textbox', { name: 'Description des actions chorégraphiques de Temps chorégraphique 1' })).not.toBeInTheDocument();
  });

  it('deletes a confirmed phrase, shifts later timings, renumbers lines and focuses the next phrase', () => {
    const { container } = render(<App />);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 1.1' }), { target: { value: 'Première' } });
    const firstEnd = screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' });
    fireEvent.change(firstEnd, { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la première ligne' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 2.1' }), { target: { value: 'À retirer' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' }), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la première ligne' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 3.1' }), { target: { value: 'Dernière' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 3' }), { target: { value: '20' } });

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer Phrase d’armes 2' }));

    expect(screen.getByRole('heading', { name: 'Phrase d’armes 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Phrase d’armes 2' })).toBeInTheDocument();
    expect(screen.queryByDisplayValue('À retirer')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Détail libre, ligne 2.1' })).toHaveValue('Dernière');
    expect(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' })).toHaveValue(15);
    expect(within(screen.getByRole('region', { name: 'Phrase d’armes 2' })).getByText('10.0')).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Phrase d’armes 2' }));
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}').sections.filter((section: { type: string }) => section.type === 'phrase').map((phrase: { end: number }) => phrase.end)).toEqual([10, 15]);
    expect(container.querySelectorAll('.phrase-group')).toHaveLength(2);
  });

  it('cancels deletion of a phrase with actions and keeps the last phrase undeletable', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 1.1' }), { target: { value: 'Action' } });
    const deletePhrase = screen.getByRole('button', { name: 'Supprimer Phrase d’armes 1' });
    expect(deletePhrase).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));
    expect(screen.getByRole('button', { name: 'Supprimer Phrase d’armes 1' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer Phrase d’armes 1' }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Phrase d’armes 1' })).toBeInTheDocument();
  });

  it('applies phrase end changes without blur to following timings, storage and duration calculation', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 1.1' }), { target: { value: 'Action' } });
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));
    const firstEnd = screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' });
    fireEvent.focus(firstEnd);
    fireEvent.change(firstEnd, { target: { value: '5.5' } });

    expect(screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' })).toHaveValue(5.5);
    const secondPhrase = screen.getByRole('region', { name: 'Phrase d’armes 2' });
    expect(within(secondPhrase).getByText('5.5')).toBeInTheDocument();
    const savedDraft = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(savedDraft.sections[0].end).toBe(5.5);
    expect(savedDraft.sections[1].end).toBe(5.5);
    fireEvent.click(screen.getByRole('button', { name: 'Calculer la durée d’opposition' }));
    expect(screen.getByRole('textbox', { name: 'Durée d’opposition' })).toHaveValue('00m:05.5s');
  });

  it('renames all exact attacker and defender references when a fighter name is committed', () => {
    render(<App />);
    const attacker1 = screen.getByRole('combobox', { name: 'Attaquant, ligne 1.1' });
    const defender1 = screen.getByRole('combobox', { name: 'Défenseur facultatif, ligne 1.1' });
    fireEvent.change(attacker1, { target: { value: 'Combattant A' } });
    fireEvent.change(defender1, { target: { value: 'Combattant A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une ligne après 1.1' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Attaquant, ligne 1.2' }), { target: { value: 'Combattant A bis' } });

    const fighter = screen.getByRole('textbox', { name: 'Nom du combattant 1' });
    fireEvent.focus(fighter);
    fireEvent.change(fighter, { target: { value: 'Alice' } });
    expect(attacker1).toHaveValue('Combattant A');
    fireEvent.keyDown(fighter, { key: 'Enter' });

    expect(fighter).toHaveValue('Alice');
    expect(attacker1).toHaveValue('Alice');
    expect(defender1).toHaveValue('Alice');
    expect(screen.getByRole('combobox', { name: 'Attaquant, ligne 1.2' })).toHaveValue('Combattant A bis');
    const savedDraft = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(savedDraft.fighters[0].name).toBe('Alice');
    expect(savedDraft.sections[0].lines[0].attacker).toBe('Alice');
    expect(savedDraft.sections[0].lines[0].defender).toBe('Alice');
  });

  it('restores an existing fighter name when cleared and leaves new empty fighters unlinked', () => {
    render(<App />);
    const attacker = screen.getByRole('combobox', { name: 'Attaquant, ligne 1.1' });
    fireEvent.change(attacker, { target: { value: 'Combattant A' } });

    const fighter = screen.getByRole('textbox', { name: 'Nom du combattant 1' });
    fireEvent.change(fighter, { target: { value: '' } });
    fireEvent.blur(fighter);
    expect(fighter).toHaveValue('Combattant A');
    expect(attacker).toHaveValue('Combattant A');

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un combattant' }));
    const newFighter = screen.getByRole('textbox', { name: 'Nom du combattant 3' });
    fireEvent.change(newFighter, { target: { value: 'Alice' } });
    fireEvent.blur(newFighter);
    expect(attacker).toHaveValue('Combattant A');
  });

  it('offers combined actions in the hand field and clears then hides the foot field', () => {
    render(<App />);
    const combinedMovement = screen.getByRole('button', { name: /Mouvement combiné :Supernova/ });
    expect(combinedMovement.querySelectorAll('img')).toHaveLength(2);

    const hand = screen.getByRole('combobox', { name: 'Mouvement de main, ligne 1.1' });
    const feet = screen.getByRole('combobox', { name: 'Mouvement de pieds, ligne 1.1' });
    fireEvent.change(feet, { target: { value: 'Marche' } });
    fireEvent.change(hand, { target: { value: 'Supernova' } });
    expect(screen.queryByRole('combobox', { name: 'Mouvement de pieds, ligne 1.1' })).not.toBeInTheDocument();

    fireEvent.change(hand, { target: { value: 'Parade' } });
    expect(screen.getByRole('combobox', { name: 'Mouvement de pieds, ligne 1.1' })).toHaveValue('');
  });

  it('stores project information and assistant identities in the local draft', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un combattant' }));
    expect(screen.getByText('Kata')).toBeInTheDocument();
    screen.getAllByText('Fiche FFE').forEach((summary) => fireEvent.click(summary));
    fireEvent.change(screen.getByRole('textbox', { name: 'Prénom du combattant 1' }), { target: { value: 'Alice' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Nom de famille du combattant 2' }), { target: { value: 'Martin' } });
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Capitaine' })[2]);
    expect(screen.getByText('Bataille')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mouvement d’ensemble' }));
    expect(screen.getByText('Ensemble')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Titre de la chorégraphie' }), { target: { value: 'Le duel' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Informations : intrigue, musiques' }), { target: { value: 'Une intrigue\nUne musique' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un assistant' }));
    fireEvent.click(screen.getByText('Assistant 1'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Prénom de l’assistant 1' }), { target: { value: 'Sam' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Rôle de l’assistant 1' }), { target: { value: 'Figurant' } });

    const savedDraft = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(savedDraft.info).toMatchObject({ title: 'Le duel', notes: 'Une intrigue\nUne musique', ensemble: true });
    expect(savedDraft.assistants[0]).toMatchObject({ firstName: 'Sam', role: 'Figurant' });
  });

  it('ignores declared fighter names and recalculates when FFE information is cleared or removed', () => {
    render(<App />);
    expect(screen.getByText('Kata')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nom du combattant 1' }), { target: { value: 'Alice' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un combattant' }));
    expect(screen.getByText('Kata')).toBeInTheDocument();
    screen.getAllByText('Fiche FFE').forEach((summary) => fireEvent.click(summary));

    fireEvent.change(screen.getByRole('textbox', { name: 'Prénom du combattant 1' }), { target: { value: 'Alice' } });
    expect(screen.getByText('Kata')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nom de famille du combattant 2' }), { target: { value: 'Martin' } });
    expect(screen.getByText('Duel')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nom de famille du combattant 2' }), { target: { value: '   ' } });
    expect(screen.getByText('Kata')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nom de famille du combattant 2' }), { target: { value: 'Martin' } });
    expect(screen.getByText('Duel')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le combattant 2' }));
    expect(screen.getByText('Kata')).toBeInTheDocument();
  });

  it('calculates opposition duration on demand from the entered phrase timings', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 1.1' }), { target: { value: 'Action' } });
    const firstEnd = screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 1' });
    fireEvent.change(firstEnd, { target: { value: '10' } });
    fireEvent.blur(firstEnd);
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une Phrase d’armes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la première ligne' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Détail libre, ligne 2.1' }), { target: { value: 'Suite' } });
    const secondEnd = screen.getByRole('spinbutton', { name: 'Fin de Phrase d’armes 2' });
    fireEvent.change(secondEnd, { target: { value: '15' } });
    fireEvent.blur(secondEnd);
    fireEvent.click(screen.getByRole('button', { name: 'Calculer la durée d’opposition' }));
    expect(screen.getByRole('textbox', { name: 'Durée d’opposition' })).toHaveValue('00m:15s');
  });

  it('shows separate defender movement suggestions by category', () => {
    render(<App />);
    const defender = screen.getByRole('combobox', { name: 'Défenseur facultatif, ligne 1.1' });
    expect(screen.queryByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' })).not.toBeInTheDocument();
    fireEvent.change(defender, { target: { value: 'Combattant B' } });

    const handReaction = screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' });
    const footReaction = screen.getByRole('combobox', { name: 'Mouvement de pieds du défenseur, ligne 1.1' });
    fireEvent.focus(handReaction);
    expect(within(screen.getByRole('listbox', { name: /Mouvement de main du défenseur/ })).getByRole('option', { name: 'Quarte' })).toBeInTheDocument();
    expect(within(screen.getByRole('listbox', { name: /Mouvement de main du défenseur/ })).queryByRole('option', { name: 'Marche' })).not.toBeInTheDocument();
    fireEvent.focus(footReaction);
    expect(within(screen.getByRole('listbox', { name: /Mouvement de pieds du défenseur/ })).getByRole('option', { name: 'Marche' })).toBeInTheDocument();
    expect(within(screen.getByRole('listbox', { name: /Mouvement de pieds du défenseur/ })).queryByRole('option', { name: 'Quarte' })).not.toBeInTheDocument();
  });

  it('keeps reaction while replacing a defender and clears it on blur when defender remains empty', () => {
    render(<App />);
    const defender = screen.getByRole('combobox', { name: 'Défenseur facultatif, ligne 1.1' });
    fireEvent.change(defender, { target: { value: 'Combattant B' } });
    const reaction = screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' });
    fireEvent.change(reaction, { target: { value: 'Esquive' } });

    fireEvent.change(defender, { target: { value: '' } });
    fireEvent.change(defender, { target: { value: 'Combattant A' } });
    expect(screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' })).toHaveValue('Esquive');

    fireEvent.change(defender, { target: { value: '' } });
    fireEvent.blur(defender);
    expect(screen.queryByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' })).not.toBeInTheDocument();
    fireEvent.change(defender, { target: { value: 'Combattant B' } });
    expect(screen.getByRole('combobox', { name: 'Mouvement de main du défenseur, ligne 1.1' })).toHaveValue('');
  });

  it('removes the saved draft without immediately writing a default draft back', () => {
    window.localStorage.setItem('forgechoree.project.v1', JSON.stringify({ fighters: ['Perso'], lines: [] }));
    window.confirm = () => true;
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Effacer le brouillon local' }));
    expect(window.localStorage.getItem('forgechoree.project.v1')).toBeNull();
    expect(window.localStorage.getItem('forgechoree.project.v2')).toBeNull();
    expect(window.localStorage.getItem('forgechoree.project.v3')).toBeNull();
    expect(window.localStorage.getItem('forgechoree.project.v4')).toBeNull();
    expect(window.localStorage.getItem('forgechoree.project.v7')).toBeNull();
    expect(window.localStorage.getItem('forgechoree.project.v8')).toBeNull();
    expect(window.localStorage.getItem('forgechoree.project.v9')).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/brouillon local a été effacé/i)).toHaveAttribute('role', 'status');
  });
});
