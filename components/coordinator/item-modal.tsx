"use client";

import type React from "react";
import { useState, useEffect, useRef } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { itemSchema, itemEditSchema } from "@/lib/schemas";
import type { Item, User } from "@/lib/types";
import { Loader2, X, ImagePlus, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface ItemModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: Item | null;
  workId?: number;
  onSubmit: (data: any) => Promise<void> | void;
  isSubmitting?: boolean;
  coordinator?: boolean;
  contractors?: User[];
  editingQuoteItem?: any;
  titles?: string[] | null;
  selectedTitle?: string;
}

export function ItemModal({
  open,
  onOpenChange,
  item,
  workId,
  onSubmit,
  isSubmitting = false,
  coordinator = true,
  contractors = [],
  editingQuoteItem,
  titles = [],
  selectedTitle = "",
}: ItemModalProps) {
  const isEditing = Boolean(item);
  const isEditingQuote = Boolean(editingQuoteItem);
  const [showSummary, setShowSummary] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<any>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [filePreviews, setFilePreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    contractorId: "",
    active: true,
    construimosAG: false,
    actividad: "",
    unidad: "UND",
    cantidad: "",
    precioUnitario: "",
    precioTotal: "",
    materialesObservaciones: "",
    otherContractorName: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) {
      setShowSummary(false);
      setPendingPayload(null);
      setSelectedFiles([]);
      setFilePreviews([]);
      return;
    }

    if (editingQuoteItem) {

      // Support string-encoded JSON if the backend returns it that way
      let subqData: any = editingQuoteItem.subquotations;
      if (typeof subqData === "string") {
        try { subqData = JSON.parse(subqData); } catch (e) { subqData = {}; }
      }

      let materialsData: any = editingQuoteItem.materials;
      if (typeof materialsData === "string") {
        try { materialsData = JSON.parse(materialsData); } catch (e) { materialsData = {}; }
      }

      // Exact mapping from schema example: item_1
      const subq = subqData?.item_1 || {};

      setFormData({
        title: item?.title || "",
        description: item?.description || "",
        contractorId: item?.contractorId?.toString() || "",
        active: item?.active ?? true,
        construimosAG: true,
        actividad: subq.description || "",
        unidad: subq.unit || "UND",
        cantidad: subq.measure?.toString() || "",
        precioUnitario: subq.unitValue?.toString() || "",
        precioTotal: subq.totalValue?.toString() || editingQuoteItem.subtotal?.toString() || "",
        materialesObservaciones: materialsData?.description || "",
        otherContractorName: item?.otherContractorName || "",
      });
    } else if (item) {
      // Buscar si tiene una cotización inicial (referencia o ConstruimosAG)
      const initialQuote = item.quoteItems?.find((q: any) => !q.assignedContractorId && !q.ConstruimosAG)
        || item.quoteItems?.find((q: any) => q.ConstruimosAG);

      let subq: any = {};
      let materialsData: any = {};

      if (initialQuote) {
        let subqData = initialQuote.subquotations;
        if (typeof subqData === "string") try { subqData = JSON.parse(subqData); } catch (e) { subqData = {}; }
        subq = subqData?.item_1 || {};

        let mats = initialQuote.materials;
        if (typeof mats === "string") try { mats = JSON.parse(mats); } catch (e) { mats = {}; }
        materialsData = mats || {};
      }

      setFormData({
        title: item.title || "",
        description: item.description,
        contractorId: item.contractorId?.toString() || "",
        active: item.active,
        construimosAG: initialQuote?.ConstruimosAG ?? false,
        actividad: subq.description || "",
        unidad: subq.unit || "UND",
        cantidad: subq.measure?.toString() || "",
        precioUnitario: subq.unitValue?.toString() || "",
        precioTotal: subq.totalValue?.toString() || "",
        materialesObservaciones: materialsData?.description || "",
        otherContractorName: item.otherContractorName || "",
      });
    } else {
      setFormData({
        title: selectedTitle,
        description: "",
        contractorId: "",
        active: true,
        construimosAG: false,
        actividad: "",
        unidad: "UND",
        cantidad: "",
        precioUnitario: "",
        precioTotal: "",
        materialesObservaciones: "",
        otherContractorName: "",
      });
    }
    setErrors({});
  }, [item, open, editingQuoteItem, selectedTitle]);

  const formatCurrency = (value: string | number) => {
    if (!value && value !== 0) return "";
    // Ensure we are working with a string that has . as decimal separator for parseFloat
    let strValue = value.toString().replace(/,/g, ".");
    const num = parseFloat(strValue);
    if (isNaN(num)) return "";
    return new Intl.NumberFormat("es-CO", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(num);
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>, field: string) => {
    let rawValue = e.target.value;

    // En es-CO, el punto (.) es separador de miles y la coma (,) es separador decimal.
    // Como el input muestra el valor formateado con puntos, debemos removerlos
    // y usar la coma como el único separador decimal válido para evitar que '1.100' se convierta en '1.1'.
    let cleanValue = rawValue.replace(/\./g, "").replace(/,/g, ".");

    let filtered = cleanValue.replace(/[^0-9.]/g, "");

    const parts = filtered.split('.');
    let finalValue = parts[0];
    if (parts.length > 1) {
      finalValue += '.' + parts[1];
    }

    setFormData(prev => ({ ...prev, [field]: finalValue }));
  };

  // Recalculate Total
  useEffect(() => {
    if (formData.cantidad && formData.precioUnitario) {
      // Normalize cantidad and precioUnitario (replace comma with dot if any)
      const cantStr = formData.cantidad.toString().replace(/,/g, ".");
      const puStr = formData.precioUnitario.toString().replace(/,/g, ".");

      const cant = Number.parseFloat(cantStr);
      const pu = Number.parseFloat(puStr);
      if (!isNaN(cant) && !isNaN(pu)) {
        setFormData(prev => ({ ...prev, precioTotal: (cant * pu).toString() }));
      }
    }
  }, [formData.cantidad, formData.precioUnitario]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files ?? []);
    const combined = [...selectedFiles, ...newFiles].slice(0, 3);
    setSelectedFiles(combined);
    setFilePreviews(combined.map((f) => URL.createObjectURL(f)));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    const next = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(next);
    setFilePreviews(next.map((f) => URL.createObjectURL(f)));
  };

  const [localLoading, setLocalLoading] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrors({});

    try {
      // Validaciones si se llenan campos de cotización
      if (isEditingQuote && formData.actividad.trim() === "" && (formData.cantidad || formData.precioUnitario)) {
        setErrors(prev => ({ ...prev, actividad: "La actividad es obligatoria" }));
        return;
      }
      if (formData.cantidad && Number.parseFloat(formData.cantidad.toString().replace(/,/g, ".")) <= 0) {
        setErrors(prev => ({ ...prev, cantidad: "La cantidad debe ser mayor a 0" }));
        return;
      }
      if (formData.construimosAG && (!formData.precioUnitario || Number.parseFloat(formData.precioUnitario.toString().replace(/,/g, ".")) <= 0)) {
        setErrors(prev => ({ ...prev, precioUnitario: "El precio unitario es obligatorio para Construimos AG" }));
        return;
      }

      if (!isEditingQuote && titles && titles.length > 0) {
        if (!formData.title?.trim()) {
          setErrors(prev => ({ ...prev, title: "Debes seleccionar un título" }));
          return;
        }
      }

      const payload: any = {
        title: formData.title || null,
        description: formData.description,
        contractorId: formData.contractorId ? Number.parseInt(formData.contractorId, 10) : null,
        active: formData.active,
        construimosAG: formData.construimosAG && !isEditingQuote,
        otherContractorName: formData.contractorId === "3" ? (formData.otherContractorName || null) : null,
        files: selectedFiles,
      };

      if (formData.cantidad || isEditingQuote) {
        // Normalize for API
        const cantStr = formData.cantidad.toString().replace(/,/g, ".");
        const puStr = formData.precioUnitario.toString().replace(/,/g, ".");
        const ptStr = formData.precioTotal.toString().replace(/,/g, ".");

        payload.quoteData = {
          actividad: formData.actividad,
          unidad: formData.unidad,
          cantidad: Number.parseFloat(cantStr || "0"),
          precioUnitario: Number.parseFloat(puStr || "0"),
          precioTotal: Number.parseFloat(ptStr || "0"),
          materialesObservaciones: formData.materialesObservaciones,
        };
      }

      if (isEditing && !isEditingQuote) {
        itemEditSchema.parse({ description: payload.description });
      } else if (!isEditingQuote) {
        itemSchema.parse({ description: payload.description });
      }

      if (!isEditing && !isEditingQuote && !showSummary) {
        setPendingPayload(payload);
        setShowSummary(true);
        return;
      }

      submittingRef.current = true;
      setLocalLoading(true);
      await onSubmit(payload);
      onOpenChange(false);
    } catch (error: any) {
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
      console.error(error);
    } finally {
      submittingRef.current = false;
      setLocalLoading(false);
    }
  };

  const selectedContractor = contractors.find(
    (c) => c.id.toString() === formData.contractorId
  );

  const combinedSubmitting = isSubmitting || localLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-3xl mx-auto max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">
            {showSummary
              ? "Resumen de Creación de Ítem"
              : isEditingQuote
                ? "Modificar Cotización Construimos AG"
                : isEditing
                  ? "Editar Ítem"
                  : "Crear Nuevo Ítem"}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {showSummary
              ? "Verifica que la información sea correcta antes de crear el ítem."
              : isEditingQuote
                ? "Modifica la información de la cotización."
                : isEditing
                  ? "Modifica la información general de este ítem."
                  : "Completa la información para crear un nuevo ítem en la obra."}
          </DialogDescription>
        </DialogHeader>

        {showSummary && pendingPayload ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-muted/30 rounded-lg border">
                <h4 className="text-sm font-semibold text-purple-600 mb-3">Información General</h4>
                <div className="space-y-2 text-sm">
                  {pendingPayload.title && (
                    <div>
                      <span className="font-medium text-muted-foreground">Título:</span>
                      <p className="mt-1 font-semibold text-purple-700 dark:text-purple-400">{pendingPayload.title}</p>
                    </div>
                  )}
                  <div>
                    <span className="font-medium text-muted-foreground">Descripción:</span>
                    <p className="mt-1 break-words">{pendingPayload.description}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">Realizado por:</span>
                    <p className="mt-1 font-semibold">{pendingPayload.construimosAG ? "Construimos AG" : (selectedContractor?.name || "Sin contratista asignado")}</p>
                  </div>
                </div>
              </div>

              {pendingPayload.quoteData && (
                <div className="p-4 bg-purple-50 dark:bg-purple-900/10 rounded-lg border border-purple-100 dark:border-purple-800">
                  <h4 className="text-sm font-semibold text-purple-600 mb-3">Cotización Inicial</h4>
                  <div className="space-y-2 text-sm">
                    {pendingPayload.quoteData.actividad && (
                      <div>
                        <span className="font-medium text-muted-foreground">Actividad:</span>
                        <p className="mt-1 break-words">{pendingPayload.quoteData.actividad}</p>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="font-medium text-muted-foreground">Cantidad:</span>
                        <p className="mt-1">{pendingPayload.quoteData.cantidad} {pendingPayload.quoteData.unidad}</p>
                      </div>
                      <div>
                        <span className="font-medium text-muted-foreground">Precio Unitario:</span>
                        <p className="mt-1">{pendingPayload.construimosAG ? `$${Number(pendingPayload.quoteData.precioUnitario).toLocaleString()}` : "N/A"}</p>
                      </div>
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">Precio Total:</span>
                      <p className="mt-1 font-bold text-purple-700 dark:text-purple-400">{pendingPayload.construimosAG ? `$${Number(pendingPayload.quoteData.precioTotal).toLocaleString()}` : "N/A"}</p>
                    </div>
                    {pendingPayload.quoteData.materialesObservaciones && (
                      <div>
                        <span className="font-medium text-muted-foreground">Materiales/Observaciones:</span>
                        <p className="mt-1 break-words">{pendingPayload.quoteData.materialesObservaciones}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSummary(false)}
                className="w-full sm:w-auto"
                disabled={combinedSubmitting}
              >
                Volver a editar
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  if (submittingRef.current) return;
                  submittingRef.current = true;
                  try {
                    setLocalLoading(true);
                    await onSubmit(pendingPayload);
                    onOpenChange(false);
                  } catch (e) {
                    console.error(e);
                  } finally {
                    submittingRef.current = false;
                    setLocalLoading(false);
                  }
                }}
                className="w-full sm:w-auto bg-green-500 hover:bg-green-600 text-white flex items-center justify-center gap-2"
                disabled={combinedSubmitting}
              >
                {combinedSubmitting && <Loader2 className="animate-spin h-4 w-4" />}
                Confirmar y crear ítem
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {isEditing && item && !isEditingQuote && (
              <div className="hidden">
                <Label>Item ID</Label>
                <Input value={`#${item.id}`} disabled className="bg-muted" />
              </div>
            )}

            {(!isEditingQuote && titles && titles.length > 0) && (
              <div className="space-y-2">
                <Label>Título Padre</Label>
                <Input value={formData.title} disabled className="bg-muted dark:text-black/80 font-semibold" />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="description">
                Actividad <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Describe el ítem..."
                rows={3}
                aria-invalid={!!errors.description}
                disabled={combinedSubmitting || isEditingQuote}
                className={isEditing ? "bg-muted dark:text-black/80" : "dark:text-black/80"}
              />
              {errors.description && (
                <p className="text-sm text-destructive">{errors.description}</p>
              )}
              {isEditing && (
                <p className="text-xs text-muted-foreground">
                  La descripción no puede ser modificada
                </p>
              )}
            </div>

            {(!isEditing || isEditingQuote) && (
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="construimosAG"
                  checked={formData.construimosAG}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, construimosAG: checked as boolean })
                  }
                  disabled={combinedSubmitting || isEditingQuote}
                />
                <Label
                  htmlFor="construimosAG"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                >
                  Es realizado por Construimos AG
                </Label>
              </div>
            )}

            {/* Contratista o Cotización */}
            {(!formData.construimosAG || isEditing) && !isEditingQuote && (
              <div className="space-y-2">
                <Label htmlFor="contractorId">Contratista</Label>
                {isEditing ? (
                  <>
                    <Input
                      id="contractorId"
                      value={selectedContractor?.name || "Sin contratista asignado"}
                      disabled
                      className="bg-muted dark:text-black/80"
                    />
                    <p className="text-xs text-muted-foreground">
                      El contratista no puede ser modificado
                    </p>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <Select
                      value={formData.contractorId || "none"}
                      onValueChange={(value) => {
                        if (value === "none") {
                          setFormData({ ...formData, contractorId: "" });
                        } else {
                          setFormData({ ...formData, contractorId: value });
                        }
                      }}
                      disabled={combinedSubmitting}
                    >
                      <SelectTrigger className="w-full dark:text-black/80">
                        <SelectValue placeholder="Seleccionar contratista (opcional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          <span className="text-muted-foreground">Sin contratista</span>
                        </SelectItem>
                        {contractors.map((contractor) => (
                          <SelectItem
                            key={contractor.id}
                            value={contractor.id.toString()}
                          >
                            {contractor.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {formData.contractorId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 shrink-0"
                        onClick={() => setFormData({ ...formData, contractorId: "" })}
                        disabled={combinedSubmitting}
                      >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Limpiar selección</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* otherContractorName: solo cuando contractorId === "3" */}
            {formData.contractorId === "3" && !isEditing && !isEditingQuote && (
              <div className="space-y-2">
                <Label htmlFor="otherContractorName">Nombre del Contratista <span className="text-red-500">*</span></Label>
                <Input
                  id="otherContractorName"
                  value={formData.otherContractorName}
                  onChange={(e) => setFormData({ ...formData, otherContractorName: e.target.value })}
                  placeholder="Nombre del contratista externo..."
                  disabled={combinedSubmitting}
                />
              </div>
            )}

            {/* Carga de imágenes (documentación visual) — solo al crear */}
            {!isEditing && !isEditingQuote && (
              <div className="space-y-2">
                <Label>Documentación Visual <span className="text-xs text-muted-foreground">(máx. 3 imágenes, 5 MB c/u, JPG/PNG)</span></Label>
                <div className="flex flex-wrap gap-3">
                  {filePreviews.map((src, i) => (
                    <div key={i} className="relative w-24 h-24 rounded-md overflow-hidden border">
                      <img src={src} alt={`preview-${i}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        className="absolute top-0.5 right-0.5 bg-black/60 rounded-full p-0.5"
                        onClick={() => removeFile(i)}
                      >
                        <Trash2 className="h-3 w-3 text-white" />
                      </button>
                    </div>
                  ))}
                  {selectedFiles.length < 3 && (
                    <button
                      type="button"
                      className="w-24 h-24 rounded-md border-2 border-dashed border-muted-foreground/40 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:border-purple-400 hover:text-purple-500 transition-colors"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={combinedSubmitting}
                    >
                      <ImagePlus className="h-5 w-5" />
                      <span className="text-xs">Agregar</span>
                    </button>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>
            )}

            <div className="space-y-4 p-4 border rounded-md bg-muted/20">
              <div className="font-semibold text-sm">Información de la Actividad / Cotización</div>

              {isEditingQuote && (
                <div className="space-y-2">
                  <Label htmlFor="actividad">Actividad <span className="text-red-500">*</span></Label>
                  <Textarea
                    id="actividad"
                    value={formData.actividad}
                    onChange={(e) => setFormData({ ...formData, actividad: e.target.value })}
                    placeholder="Descripción de la actividad..."
                    disabled={combinedSubmitting}
                  />
                  {errors.actividad && <p className="text-sm text-destructive">{errors.actividad}</p>}
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-2 min-w-0">
                  <Label htmlFor="cantidad" className="truncate block">Cantidad <span className="text-red-500">*</span></Label>
                  <Input
                    id="cantidad"
                    type="text"
                    value={formData.cantidad.toString().replace(/\./g, ",")}
                    onChange={(e) => {
                      let val = e.target.value.replace(/[^0-9.,]/g, "");
                      const lastDot = val.lastIndexOf(".");
                      const lastComma = val.lastIndexOf(",");
                      const lastSep = Math.max(lastDot, lastComma);

                      if (lastSep !== -1) {
                        const intP = val.substring(0, lastSep).replace(/[.,]/g, "");
                        const decP = val.substring(lastSep + 1).replace(/[.,]/g, "");
                        setFormData({ ...formData, cantidad: intP + "." + decP });
                      } else {
                        setFormData({ ...formData, cantidad: val });
                      }
                    }}
                    placeholder="0,00"
                    disabled={combinedSubmitting}
                    className="w-full"
                  />
                  {errors.cantidad && <p className="text-sm text-destructive truncate">{errors.cantidad}</p>}
                </div>

                <div className="space-y-2 min-w-0">
                  <Label htmlFor="unidad" className="truncate block">Unidad</Label>
                  <Select
                    value={formData.unidad}
                    onValueChange={(value) => setFormData({ ...formData, unidad: value })}
                    disabled={combinedSubmitting}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue className="truncate" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UND">UND</SelectItem>
                      <SelectItem value="M2">M2</SelectItem>
                      <SelectItem value="M3">M3</SelectItem>
                      <SelectItem value="ML">ML</SelectItem>
                      <SelectItem value="KM">KM</SelectItem>
                      <SelectItem value="KG">KG</SelectItem>
                      <SelectItem value="LT">LT</SelectItem>
                      <SelectItem value="GLB">GLB</SelectItem>
                      <SelectItem value="HR">HR</SelectItem>
                      <SelectItem value="DIA">DIA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 min-w-0">
                  <Label htmlFor="precioUnitario" className="whitespace-nowrap truncate block">
                    Precio U. <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="precioUnitario"
                    type="text"
                    value={formData.construimosAG ? formatCurrency(formData.precioUnitario) : "N/A"}
                    onChange={(e) => handleCurrencyChange(e, "precioUnitario")}
                    placeholder={formData.construimosAG ? "0" : "N/A"}
                    disabled={combinedSubmitting || !formData.construimosAG}
                    className={`w-full font-medium ${!formData.construimosAG ? 'bg-muted italic' : ''}`}
                  />
                  {errors.precioUnitario && <p className="text-sm text-destructive truncate">{errors.precioUnitario}</p>}
                </div>

                <div className="space-y-2 min-w-0">
                  <Label htmlFor="precioTotal" className="truncate block">Precio Total</Label>
                  <Input
                    id="precioTotal"
                    type="text"
                    value={formData.construimosAG ? formatCurrency(formData.precioTotal) : "N/A"}
                    readOnly
                    className={`bg-muted w-full font-bold ${!formData.construimosAG ? 'italic' : ''}`}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="materialesObservaciones">Materiales y/o Observaciones</Label>
                <Textarea
                  id="materialesObservaciones"
                  value={formData.materialesObservaciones}
                  onChange={(e) => setFormData({ ...formData, materialesObservaciones: e.target.value })}
                  placeholder="Materiales requeridos u observaciones adicionales..."
                  disabled={combinedSubmitting}
                  rows={2}
                />
              </div>
            </div>

            <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="w-full sm:w-auto"
                disabled={combinedSubmitting}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="w-full sm:w-auto bg-purple-500 hover:bg-purple-600 text-white flex items-center justify-center gap-2"
                disabled={combinedSubmitting}
              >
                {combinedSubmitting && <Loader2 className="animate-spin h-4 w-4" />}
                {isEditingQuote
                  ? "Guardar cotización"
                  : isEditing
                    ? "Guardar cambios"
                    : "Crear ítem"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}