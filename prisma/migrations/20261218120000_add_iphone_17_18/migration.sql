-- AlterEnum
-- Agrega las líneas iPhone 17 (17, 17 Pro, 17 Pro Max) y iPhone 18 (18 Pro, 18 Pro Max).
-- Solo añade valores: no modifica ni borra datos existentes.
ALTER TYPE "PhoneModel" ADD VALUE 'iphone17';
ALTER TYPE "PhoneModel" ADD VALUE 'iphone17pro';
ALTER TYPE "PhoneModel" ADD VALUE 'iphone17promax';
ALTER TYPE "PhoneModel" ADD VALUE 'iphone18pro';
ALTER TYPE "PhoneModel" ADD VALUE 'iphone18promax';
