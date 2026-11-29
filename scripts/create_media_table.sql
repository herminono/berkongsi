-- Jalankan sekali pada database yang ditunjuk MEDIA_DATABASE_URL.
CREATE TABLE IF NOT EXISTS media_objects (
    object_key varchar(200) PRIMARY KEY, -- UUID dan prefix yang aman.
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 4194304), -- JPEG maksimum 4 MiB.
    created_at timestamptz NOT NULL DEFAULT now() -- Waktu penyimpanan.
);
