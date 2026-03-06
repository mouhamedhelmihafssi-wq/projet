-- Migration pour adapter la table reservations au contrôleur
-- Exécuter ce script sur la base cleanhome_db

USE cleanhome_db;

-- Supprimer la vue qui dépend de la table reservations
DROP VIEW IF EXISTS vue_reservations_completes;

-- Supprimer les foreign keys des tables qui référencent reservations
-- (on les recréera après)

-- Modifier la table reservations pour correspondre au contrôleur
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS type_service VARCHAR(50) AFTER client_id,
  ADD COLUMN IF NOT EXISTS titre VARCHAR(255) AFTER type_service,
  ADD COLUMN IF NOT EXISTS description TEXT AFTER titre,
  ADD COLUMN IF NOT EXISTS adresse_service TEXT AFTER description,
  ADD COLUMN IF NOT EXISTS date_service DATE AFTER code_postal,
  ADD COLUMN IF NOT EXISTS duree_estimee INT AFTER heure_debut,
  ADD COLUMN IF NOT EXISTS prix_propose DECIMAL(10, 2) AFTER duree_estimee,
  ADD COLUMN IF NOT EXISTS nettoyeur_id INT AFTER client_id,
  ADD COLUMN IF NOT EXISTS date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER prix_propose,
  ADD COLUMN IF NOT EXISTS motif_annulation TEXT,
  ADD COLUMN IF NOT EXISTS date_annulation TIMESTAMP NULL;

-- Rendre type_lieu_id optionnel (le contrôleur n'utilise pas cette colonne)
ALTER TABLE reservations MODIFY COLUMN type_lieu_id INT NULL;

-- Mettre à jour le statut ENUM pour inclure les valeurs utilisées par le contrôleur
ALTER TABLE reservations MODIFY COLUMN statut ENUM('en_attente', 'en_recherche', 'en_negociation', 'affectee', 'confirmee', 'en_cours', 'terminee', 'annulee') DEFAULT 'en_attente';

-- Recréer la vue
CREATE VIEW vue_reservations_completes AS
SELECT
    r.*,
    c.nom AS client_nom,
    c.prenom AS client_prenom,
    c.email AS client_email,
    c.telephone AS client_telephone,
    n.nom AS nettoyeur_nom,
    n.prenom AS nettoyeur_prenom
FROM reservations r
LEFT JOIN clients c ON r.client_id = c.id
LEFT JOIN nettoyeurs n ON r.nettoyeur_id = n.id;

-- Ajouter les colonnes de localisation à la table clients
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS ville VARCHAR(100) AFTER telephone,
  ADD COLUMN IF NOT EXISTS region VARCHAR(100) AFTER ville,
  ADD COLUMN IF NOT EXISTS adresse TEXT AFTER region,
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8) AFTER adresse,
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8) AFTER latitude;
