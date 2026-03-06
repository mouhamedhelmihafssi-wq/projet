-- Migration : Création de la table offres séparée
-- Exécuter ce script sur la base cleanhome_db

USE cleanhome_db;

-- ============================================
-- Table : offres
-- ============================================
CREATE TABLE IF NOT EXISTS offres (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reservation_id INT NOT NULL UNIQUE,
    client_id INT NOT NULL,
    type_service VARCHAR(50),
    titre VARCHAR(255),
    description TEXT,
    ville VARCHAR(100),
    adresse TEXT,
    date_service DATE,
    heure_debut TIME,
    prix_propose DECIMAL(10, 2),
    statut ENUM('active', 'pourvue', 'annulee') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
    INDEX idx_statut (statut),
    INDEX idx_client (client_id),
    INDEX idx_ville (ville),
    INDEX idx_date (date_service)
);

-- Peupler la table offres depuis les réservations existantes en_attente
INSERT IGNORE INTO offres (reservation_id, client_id, type_service, titre, description, ville, adresse, date_service, heure_debut, prix_propose, statut)
SELECT
    r.id,
    r.client_id,
    tl.nom,
    r.commentaire_client,
    r.commentaire_client,
    r.ville,
    r.adresse,
    r.date_reservation,
    r.heure_debut,
    r.prix_propose_client,
    CASE
        WHEN r.statut = 'en_attente' THEN 'active'
        WHEN r.statut = 'annulee' THEN 'annulee'
        ELSE 'pourvue'
    END
FROM reservations r
LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id;
