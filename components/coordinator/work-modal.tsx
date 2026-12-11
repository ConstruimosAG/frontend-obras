"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { workSchema, workEditSchema } from "@/lib/schemas";
import type { Work } from "@/lib/types";
import { FIXED_ARCHITECTS, OTHER_ARCHITECT_VALUE } from "@/lib/architects";
import { useArchitects } from "@/hooks/work/useArchitects";
import { Loader2 } from "lucide-react";

// Prefijos para distinguir, dentro del mismo Select, un arquitecto traído
// en vivo de Campus (tiene id real allá) de uno de la lista fija local
// (nunca se registra en Campus, por eso no tiene un id real que usar).
const CAMPUS_PREFIX = "campus-";
const FIXED_PREFIX = "fixed-";

interface WorkModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  work?: Work | null;
  onSubmit: (data: {
    code?: string;
    quotationDeadline: string;
    finalized?: boolean;
    architectId?: number | null;
    architectName?: string | null;
  }) => Promise<boolean | void> | boolean | void;
  isSubmitting?: boolean;
  isAdmin?: boolean;
}

// Convertir fecha del backend (UTC/ISO) a formato local YYYY-MM-DD para el input
function formatDateForInput(dateString: string | Date | null): string {
  if (!dateString) return "";

  const date = new Date(dateString);

  // Obtener componentes en zona horaria LOCAL
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Convertir fecha del input (YYYY-MM-DD) a ISO con mediodía para evitar cambios de día
function formatDateForSubmit(dateString: string): string {
  if (!dateString) return "";

  // El input tipo date devuelve "YYYY-MM-DD"
  // Agregamos hora 12:00:00 en zona local para evitar problemas de zona horaria
  const [year, month, day] = dateString.split("-");
  const date = new Date(Number(year), Number(month) - 1, Number(day), 12, 0, 0);

  // Convertir a ISO string
  return date.toISOString();
}

export function WorkModal({
  open,
  onOpenChange,
  work,
  onSubmit,
  isSubmitting = false,
  isAdmin = false,
}: WorkModalProps) {
  const isEditing = !!work;
  const { architects, loading: loadingArchitects } = useArchitects();
  const [formData, setFormData] = useState({
    code: "",
    quotationDeadline: "",
    finalized: false,
    // "" = nada seleccionado, "otro" = opción libre, o el id (string) de un arquitecto fijo
    architectSelection: "",
    architectName: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;

    if (work) {
      const fixedMatch = FIXED_ARCHITECTS.find(
        (a) => a.name === work.architectName
      );
      let architectSelection = "";
      if (work.architectId) {
        // Un architectId guardado solo puede venir de un arquitecto de Campus
        architectSelection = `${CAMPUS_PREFIX}${work.architectId}`;
      } else if (fixedMatch) {
        architectSelection = `${FIXED_PREFIX}${fixedMatch.id}`;
      } else if (work.architectName) {
        architectSelection = OTHER_ARCHITECT_VALUE;
      }
      setFormData({
        code: work.code,
        quotationDeadline: work.quotationDeadline
          ? formatDateForInput(work.quotationDeadline)
          : "",
        finalized: work.finalized,
        architectSelection,
        architectName: work.architectName || "",
      });
    } else {
      setFormData({
        code: "",
        quotationDeadline: "",
        finalized: false,
        architectSelection: "",
        architectName: "",
      });
    }
    setErrors({});
  }, [work, open]);

  const handleArchitectChange = (value: string) => {
    if (value === OTHER_ARCHITECT_VALUE) {
      setFormData((prev) => ({
        ...prev,
        architectSelection: value,
        architectName: "",
      }));
      return;
    }
    let name = "";
    if (value.startsWith(CAMPUS_PREFIX)) {
      const id = value.slice(CAMPUS_PREFIX.length);
      name = architects.find((a) => a.id.toString() === id)?.name || "";
    } else if (value.startsWith(FIXED_PREFIX)) {
      const id = value.slice(FIXED_PREFIX.length);
      name = FIXED_ARCHITECTS.find((a) => a.id.toString() === id)?.name || "";
    }
    setFormData((prev) => ({
      ...prev,
      architectSelection: value,
      architectName: name,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    try {
      // Convertir fecha del input a ISO antes de enviar
      const deadlineISO = formatDateForSubmit(formData.quotationDeadline);
      // Solo un arquitecto traído de Campus tiene un id real que vale la pena
      // guardar; los de la lista fija y "Otro" solo aportan el nombre.
      const architectId = formData.architectSelection.startsWith(CAMPUS_PREFIX)
        ? Number(formData.architectSelection.slice(CAMPUS_PREFIX.length))
        : null;

      if (isEditing) {
        workEditSchema.parse({
          code: formData.code,
          quotationDeadline: deadlineISO,
          finalized: formData.finalized,
          architectId,
          architectName: formData.architectName || null,
        });

        const success = await onSubmit({
          code: formData.code,
          quotationDeadline: deadlineISO,
          finalized: formData.finalized,
          architectId,
          architectName: formData.architectName || null,
        });

        if (success === false) return;
      } else {
        workSchema.parse({
          code: formData.code,
          quotationDeadline: deadlineISO,
          architectId,
          architectName: formData.architectName,
        });

        const success = await onSubmit({
          code: formData.code,
          quotationDeadline: deadlineISO,
          architectId,
          architectName: formData.architectName,
        });

        if (success === false) return;
      }

      onOpenChange(false);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.issues.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0] as string] = err.message;
          }
        });
        setErrors(newErrors);
        return;
      }
      // No lanzamos el error para que no rompa el programa,
      // el hook useWorks ya muestra el toast con el error
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">
            {isEditing ? "Editar Obra" : "Crear Nueva Obra"}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {isEditing
              ? "Modifica los datos de la obra."
              : "Completa los datos para crear una nueva obra."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="code">Código</Label>
            <Input
              id="code"
              value={formData.code}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, code: e.target.value }))
              }
              placeholder="Ej: PCN-2026-001"
              aria-invalid={!!errors.code}
              disabled={isSubmitting}
            />
            {errors.code && (
              <p className="text-sm text-destructive">{errors.code}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="quotationDeadline">
              Fecha límite de cotización
            </Label>
            <Input
              id="quotationDeadline"
              type="date"
              value={formData.quotationDeadline}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  quotationDeadline: e.target.value,
                }))
              }
              aria-invalid={!!errors.quotationDeadline}
              disabled={isSubmitting}
            />
            {errors.quotationDeadline && (
              <p className="text-sm text-destructive">
                {errors.quotationDeadline}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="architectId">Arquitecto</Label>
            <Select
              value={formData.architectSelection || undefined}
              onValueChange={handleArchitectChange}
              disabled={isSubmitting}
            >
              <SelectTrigger
                id="architectId"
                className="w-full"
                aria-invalid={!!errors.architectName}
              >
                <SelectValue
                  placeholder={
                    loadingArchitects
                      ? "Cargando arquitectos..."
                      : "Seleccionar arquitecto"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {architects.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Campus</SelectLabel>
                    {architects.map((architect) => (
                      <SelectItem
                        key={`${CAMPUS_PREFIX}${architect.id}`}
                        value={`${CAMPUS_PREFIX}${architect.id}`}
                      >
                        {architect.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
                {architects.length > 0 && <SelectSeparator />}
                <SelectGroup>
                  <SelectLabel>Lista fija</SelectLabel>
                  {FIXED_ARCHITECTS.map((architect) => (
                    <SelectItem
                      key={`${FIXED_PREFIX}${architect.id}`}
                      value={`${FIXED_PREFIX}${architect.id}`}
                    >
                      {architect.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectItem value={OTHER_ARCHITECT_VALUE}>Otro</SelectItem>
              </SelectContent>
            </Select>
            {formData.architectSelection === OTHER_ARCHITECT_VALUE && (
              <Input
                value={formData.architectName}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    architectName: e.target.value,
                  }))
                }
                placeholder="Nombre del arquitecto"
                aria-invalid={!!errors.architectName}
                disabled={isSubmitting}
              />
            )}
            {errors.architectName && (
              <p className="text-sm text-destructive">
                {errors.architectName}
              </p>
            )}
          </div>

          {isEditing && isAdmin && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="finalized"
                checked={formData.finalized}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    finalized: checked as boolean,
                  }))
                }
                disabled={isSubmitting}
              />
              <Label
                htmlFor="finalized"
                className="text-sm font-medium leading-none cursor-pointer"
              >
                Marcar como finalizada
              </Label>
            </div>
          )}

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto"
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="w-full sm:w-auto bg-purple-500 hover:bg-purple-600 text-white flex items-center justify-center gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="animate-spin h-4 w-4" />}
              {isEditing ? "Guardar cambios" : "Crear obra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}